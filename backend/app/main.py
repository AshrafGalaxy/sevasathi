import asyncio
import hashlib
import hmac
import json
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Optional
from urllib.parse import parse_qsl

import httpx
from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, StreamingResponse

from app.auth import require_auth, verify_twilio_signature
from app.config import settings
from app.events import broadcaster
from app.models import (
    AlertActionRequest,
    AlertCreateRequest,
    CheckinCreateRequest,
    DemoStateResponse,
    ElderUpdateRequest,
    MedicineActionRequest,
    MedicineCreateRequest,
    MedicineItem,
    PendantRegisterRequest,
)
from app.ntfy_bridge import ntfy_listener_loop
from app.pendant_adapter import parse_text_pendant_payload
from app.ratelimit import rate_limit_guard
from app.service import (
    accept_alert,
    background_watcher_loop,
    broadcast_state,
    build_state,
    cancel_alert,
    handle_medicine_action,
    process_pendant_payload,
    resolve_alert,
    trigger_alert,
    trigger_medicine_reminder_now,
)
from app.storage import store


@asynccontextmanager
async def lifespan(_: FastAPI):
    try:
        await store.ensure_seeded()
    except httpx.HTTPError as exc:
        store.fallback_to_sqlite(type(exc).__name__)
    tasks = [asyncio.create_task(background_watcher_loop())]
    if settings.ntfy_topic_url.strip():
        tasks.append(asyncio.create_task(ntfy_listener_loop()))
    try:
        yield
    finally:
        for task in tasks:
            task.cancel()
        for task in tasks:
            try:
                await task
            except asyncio.CancelledError:
                pass
        await store.close()


app = FastAPI(title="SevaSathi API", version="1.0.0", lifespan=lifespan)

app.add_middleware(GZipMiddleware, minimum_size=500)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    return response

_cors_origins = settings.cors_origin_list
app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=_cors_origins != ["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "mode": store.mode}


@app.get("/api/config")
async def public_config() -> dict[str, Any]:
    return {
        "auth_required": settings.auth_required,
        "demo_mode": settings.demo_mode,
        "backend_mode": "supabase" if store.mode == "supabase" else "sqlite_demo",
    }


@app.get("/api/state", response_model=DemoStateResponse, dependencies=[Depends(require_auth)])
async def get_state() -> DemoStateResponse:
    return await build_state()


@app.get("/api/events/stream", dependencies=[Depends(require_auth)])
async def events_stream(
    request: Request,
    last_event_id: Optional[str] = Header(default=None, alias="Last-Event-ID"),
) -> StreamingResponse:
    queue = broadcaster.subscribe()

    async def generator():
        try:
            replayed = False
            if last_event_id and last_event_id.isdigit():
                missed = broadcaster.replay_since(int(last_event_id))
                for msg in missed:
                    yield msg
                    replayed = True

            if not replayed:
                # Send initial state snapshot on connect
                state = await build_state()
                yield f"event: state_updated\ndata: {json.dumps(state.model_dump())}\n\n"

            while True:
                if await request.is_disconnected():
                    break
                try:
                    msg = await asyncio.wait_for(queue.get(), timeout=15.0)
                    yield msg
                except asyncio.TimeoutError:
                    yield ": keepalive\n\n"
        finally:
            broadcaster.unsubscribe(queue)

    return StreamingResponse(
        generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@app.post("/api/alerts", dependencies=[Depends(require_auth), Depends(rate_limit_guard)])
async def create_alert(body: AlertCreateRequest):
    alert = await trigger_alert(body.trigger_type, is_test=body.is_test)
    return alert


@app.post("/api/alerts/{alert_id}/accept", dependencies=[Depends(require_auth)])
async def post_accept_alert(alert_id: str, body: AlertActionRequest):
    alert = await accept_alert(alert_id, body.actor_name, body.actor_role)
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    return alert


@app.post("/api/alerts/{alert_id}/resolve", dependencies=[Depends(require_auth)])
async def post_resolve_alert(alert_id: str, body: AlertActionRequest):
    alert = await resolve_alert(alert_id, body.actor_name, body.actor_role)
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    return alert


@app.post("/api/alerts/{alert_id}/cancel", dependencies=[Depends(require_auth)])
async def post_cancel_alert(alert_id: str):
    alert = await cancel_alert(alert_id)
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    return alert


@app.post("/api/alerts/{alert_id}/dtmf-accept")
async def post_dtmf_accept(
    alert_id: str,
    request: Request,
    x_twilio_signature: Optional[str] = Header(default=None, alias="X-Twilio-Signature"),
):
    """Telephony webhook for DTMF 'press 1 to accept' callbacks (JSON or Twilio form-encoded)."""
    raw_body = await request.body()
    content_type = (request.headers.get("content-type") or "").lower()
    if "application/x-www-form-urlencoded" in content_type:
        payload: dict[str, Any] = dict(parse_qsl(raw_body.decode("utf-8"), keep_blank_values=True))
    elif raw_body:
        try:
            parsed = json.loads(raw_body.decode("utf-8"))
        except json.JSONDecodeError as exc:
            raise HTTPException(status_code=422, detail="Invalid JSON payload") from exc
        if not isinstance(parsed, dict):
            raise HTTPException(status_code=422, detail="Payload must be an object")
        payload = parsed
    else:
        payload = {}

    if settings.twilio_auth_token.strip():
        ok = verify_twilio_signature(
            str(request.url),
            payload,
            x_twilio_signature or "",
            settings.twilio_auth_token.strip(),
        )
        if not ok:
            raise HTTPException(status_code=401, detail="Invalid Twilio signature")

    digits = str(payload.get("Digits") or payload.get("digits") or "")
    if digits != "1":
        return {"status": "ignored", "digits": digits}
    actor_name = str(payload.get("actor_name") or "Phone Responder")
    actor_role = str(payload.get("actor_role") or "Family")
    alert = await accept_alert(alert_id, actor_name, actor_role)
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    return alert


@app.post("/api/checkins", dependencies=[Depends(require_auth)])
async def create_checkin(body: CheckinCreateRequest):
    checkin = await store.insert_checkin(body.status, body.source, body.note)
    await broadcast_state("checkin_created")
    return checkin


@app.patch("/api/elder", dependencies=[Depends(require_auth)])
async def patch_elder(body: ElderUpdateRequest):
    elder = await store.get_elder()
    updates = body.model_dump(exclude_none=True)
    updated = elder.model_copy(update=updates)
    saved = await store.update_elder(updated)
    await broadcast_state("state_updated")
    return saved


@app.post("/api/medicines", dependencies=[Depends(require_auth)])
async def create_medicine(body: MedicineCreateRequest):
    med = MedicineItem(
        id=f"med-{uuid.uuid4().hex[:8]}",
        elder_id="elder-1",
        name=body.name.strip(),
        dosage=body.dosage.strip(),
        instruction=body.instruction.strip(),
        scheduled_time=body.scheduled_time,
        status="upcoming",
    )
    saved = await store.insert_medicine(med)
    await broadcast_state("medicine_updated")
    return saved


@app.delete("/api/medicines/{med_id}", dependencies=[Depends(require_auth)])
async def remove_medicine(med_id: str):
    deleted = await store.delete_medicine(med_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Medicine not found")
    await broadcast_state("medicine_updated")
    return {"status": "deleted", "id": med_id}


@app.post("/api/medicines/{med_id}/action", dependencies=[Depends(require_auth)])
async def post_medicine_action(med_id: str, body: MedicineActionRequest):
    med = await handle_medicine_action(med_id, body.action, body.snooze_minutes)
    if not med:
        raise HTTPException(status_code=404, detail="Medicine not found")
    return med


@app.post("/api/demo/trigger-medicine-reminder")
async def post_trigger_medicine_reminder():
    if not settings.demo_mode:
        raise HTTPException(status_code=403, detail="Demo endpoints disabled")
    med = await trigger_medicine_reminder_now()
    return {"status": "triggered", "medicine": med}


@app.post("/api/demo/reset")
async def post_demo_reset():
    if not settings.demo_mode:
        raise HTTPException(status_code=403, detail="Demo endpoints disabled")
    await store.reset_demo_data()
    await broadcast_state("demo_reset")
    return {"status": "reset"}


@app.post("/api/pendant/simulate-fall")
async def post_simulate_fall():
    if not settings.demo_mode:
        raise HTTPException(status_code=403, detail="Demo endpoints disabled")
    result = await process_pendant_payload(
        {
            "device_id": "SS-PND-001",
            "event_type": "fall",
            "is_test": True,
            "source": "dashboard_simulate_button",
        }
    )
    return result


@app.get("/api/pendant/devices", dependencies=[Depends(require_auth)])
async def list_pendant_devices():
    return await store.list_pendants()


async def _verify_device_key(device_id: Optional[str], provided_key: str) -> bool:
    if not provided_key:
        return False
    if hmac.compare_digest(provided_key, settings.pendant_device_key):
        return True
    if device_id:
        stored_hash = await store.get_device_key_hash(device_id)
        if stored_hash:
            candidate_hash = hashlib.sha256(provided_key.encode("utf-8")).hexdigest()
            return hmac.compare_digest(candidate_hash, stored_hash)
    return False


@app.post("/api/pendant/register")
async def register_pendant_device(
    body: PendantRegisterRequest,
    x_device_key: Optional[str] = Header(default=None, alias="X-Device-Key"),
    device_key: Optional[str] = Query(default=None),
):
    device_id = body.device_id.strip()
    provided_key = x_device_key or device_key or ""
    if not await _verify_device_key(device_id, provided_key):
        raise HTTPException(status_code=401, detail="Invalid or missing device key")

    from app.models import PendantDevice
    from app.storage import now_iso

    existing = await store.get_pendant_by_id(device_id)
    device = existing or PendantDevice(
        device_id=device_id,
        elder_id=body.elder_id,
        is_online=True,
        last_seen_at=now_iso(),
        last_message_type="registered",
        last_message_at=now_iso(),
    )
    if existing:
        device.is_online = True
        device.last_seen_at = now_iso()
    saved = await store.upsert_pendant(device)
    if body.api_key:
        key_hash = hashlib.sha256(body.api_key.encode("utf-8")).hexdigest()
        await store.set_device_key_hash(device_id, key_hash)
    await broadcast_state("pendant_updated")
    return saved


@app.post("/api/pendant/event", dependencies=[Depends(rate_limit_guard)])
async def post_pendant_event(
    request: Request,
    x_device_key: Optional[str] = Header(default=None, alias="X-Device-Key"),
    device_key: Optional[str] = Query(default=None),
    title: Optional[str] = Header(default=None, alias="Title"),
):
    """
    Universal endpoint for hardware pendants (JSON or plain-text/ntfy POST).
    Protected by X-Device-Key header, query param, or `device_key` in JSON body.
    """
    raw_bytes = await request.body()
    raw_text = raw_bytes.decode("utf-8", errors="replace").strip()
    payload: dict[str, Any]
    if raw_text.startswith("{"):
        try:
            parsed = json.loads(raw_text)
        except json.JSONDecodeError as exc:
            raise HTTPException(status_code=400, detail="Invalid JSON payload") from exc
        if not isinstance(parsed, dict):
            raise HTTPException(status_code=400, detail="JSON payload must be an object")
        payload = parsed
    else:
        payload = parse_text_pendant_payload(raw_text, title=title)

    raw_device_id = str(
        payload.get("device_id") or payload.get("deviceId") or payload.get("dev_id") or payload.get("id") or ""
    ).strip() or None
    provided_key = x_device_key or device_key or str(payload.get("device_key") or "")
    if not await _verify_device_key(raw_device_id, provided_key):
        raise HTTPException(status_code=401, detail="Invalid or missing device key")

    try:
        return await process_pendant_payload(payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


# Optional single-service production static serving (when `frontend/dist` is built)
_FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if (_FRONTEND_DIST / "index.html").is_file():
    if (_FRONTEND_DIST / "assets").is_dir():
        _ASSETS_DIR = (_FRONTEND_DIST / "assets").resolve()

        @app.get("/assets/{asset_path:path}")
        async def serve_immutable_asset(asset_path: str):
            target = (_ASSETS_DIR / asset_path).resolve()
            if _ASSETS_DIR not in target.parents or not target.is_file():
                raise HTTPException(status_code=404, detail="Not found")
            return FileResponse(
                str(target),
                headers={"Cache-Control": "public, max-age=31536000, immutable"},
            )

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not found")
        candidate = _FRONTEND_DIST / full_path
        if full_path and candidate.is_file():
            return FileResponse(str(candidate))
        return FileResponse(
            str(_FRONTEND_DIST / "index.html"),
            headers={"Cache-Control": "no-cache"},
        )
