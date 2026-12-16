import asyncio
import sys

import httpx
import pytest

from app.config import settings
from app.main import app
from app.storage import store


async def run_api_checks(client: httpx.AsyncClient) -> None:
    # 0. Health & Reset demo data
    r = await client.get("/api/health")
    assert r.status_code == 200, r.text

    r = await client.post("/api/demo/reset")
    assert r.status_code == 200, r.text

    state = (await client.get("/api/state")).json()
    assert state["elder"]["name"] == "Kamala Devi"
    assert state["pendant"]["battery_voltage"] is None
    assert state["pendant"]["is_online"] is False

    # 1. Check-in
    r = await client.post("/api/checkins", json={"status": "well", "source": "i_am_fine_button"})
    assert r.status_code == 200
    assert r.json()["status"] == "well"

    # 2. Trigger medicine reminder & report taken (user-reported with timestamp)
    r = await client.post("/api/demo/trigger-medicine-reminder")
    assert r.status_code == 200
    med = r.json()["medicine"]
    assert med["status"] == "due"

    r = await client.post(f"/api/medicines/{med['id']}/action", json={"action": "taken"})
    assert r.status_code == 200
    taken_med = r.json()
    assert taken_med["status"] == "taken"
    assert taken_med["reported_by"] == "user-reported"
    assert taken_med["taken_at"] is not None

    # 3. Create alert -> Created -> Notified -> Accept (does NOT resolve) -> Resolve
    r = await client.post("/api/alerts", json={"trigger_type": "help_button"})
    assert r.status_code == 200
    alert_id = r.json()["id"]
    assert r.json()["status"] == "Created"

    await asyncio.sleep(0.6)
    state = (await client.get("/api/state")).json()
    alert = next(a for a in state["alerts"] if a["id"] == alert_id)
    assert alert["status"] == "Notified"
    assert alert["escalation_level"] == 1
    assert alert["notifications"][0]["simulated"] is True

    # Accept alert (must NOT resolve it)
    r = await client.post(
        f"/api/alerts/{alert_id}/accept",
        json={"actor_name": "Suman Chatterjee", "actor_role": "Family"},
    )
    assert r.status_code == 200
    assert r.json()["status"] == "Accepted"
    assert r.json()["accepted_by_name"] == "Suman Chatterjee"
    assert r.json()["resolved_at"] is None

    # Resolve alert
    r = await client.post(
        f"/api/alerts/{alert_id}/resolve",
        json={"actor_name": "Suman Chatterjee", "actor_role": "Family"},
    )
    assert r.status_code == 200
    assert r.json()["status"] == "Resolved"

    # Cancel alert endpoint
    r = await client.post("/api/alerts", json={"trigger_type": "help_button"})
    assert r.status_code == 200
    cancel_id = r.json()["id"]
    r = await client.post(f"/api/alerts/{cancel_id}/cancel")
    assert r.status_code == 200
    assert r.json()["status"] == "Cancelled"

    # 4. Pendant endpoint security, duplicate suppression, battery optionality, TEST fall
    r = await client.post("/api/pendant/event", json={"device_id": "SS-PND-001", "event_type": "heartbeat"})
    assert r.status_code == 401

    r = await client.post(
        "/api/pendant/event",
        headers={"X-Device-Key": settings.pendant_device_key},
        json={"device_id": "SS-PND-001", "event_type": "heartbeat", "event_id": "hb-100"},
    )
    assert r.status_code == 200
    assert r.json()["status"] == "accepted"
    assert r.json()["battery_voltage"] is None

    # Duplicate event_id ignored
    r = await client.post(
        "/api/pendant/event",
        headers={"X-Device-Key": settings.pendant_device_key},
        json={"device_id": "SS-PND-001", "event_type": "heartbeat", "event_id": "hb-100"},
    )
    assert r.status_code == 200
    assert r.json()["status"] == "ignored_duplicate"

    # Heartbeat WITH battery_mv (3850 -> 3.85V)
    r = await client.post(
        "/api/pendant/event",
        headers={"X-Device-Key": settings.pendant_device_key},
        json={"device_id": "SS-PND-001", "event_type": "heartbeat", "event_id": "hb-101", "battery_mv": 3850},
    )
    assert r.status_code == 200
    assert r.json()["battery_voltage"] == 3.85

    # Simulate fall (TEST)
    r = await client.post("/api/pendant/simulate-fall")
    assert r.status_code == 200
    assert r.json()["is_test"] is True
    assert r.json()["alert_id"] is not None

    # Cleanup back to clean state
    await client.post("/api/demo/reset")


@pytest.mark.asyncio
async def test_api_integration():
    await store.ensure_seeded()
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test", timeout=10.0) as client:
        await run_api_checks(client)


@pytest.mark.asyncio
async def test_third_party_device_and_query_key():
    await store.ensure_seeded()
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test", timeout=10.0) as client:
        r = await client.post(
            "/api/pendant/event",
            params={"device_key": settings.pendant_device_key},
            json={"device_id": "ESP32-BED-99", "event_type": "hb", "seq": 1},
        )
        assert r.status_code == 200
        assert r.json()["device_id"] == "ESP32-BED-99"

        state = (await client.get("/api/state")).json()
        assert state["pendant"]["device_id"] == "ESP32-BED-99"
        assert state["pendant"]["is_online"] is True


@pytest.mark.asyncio
async def test_demo_mode_gate(monkeypatch):
    await store.ensure_seeded()
    monkeypatch.setattr(settings, "demo_mode", False)
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test", timeout=10.0) as client:
        assert (await client.post("/api/demo/reset")).status_code == 403
        assert (await client.post("/api/pendant/simulate-fall")).status_code == 403


@pytest.mark.asyncio
async def test_alert_state_machine_guards():
    await store.ensure_seeded()
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test", timeout=10.0) as client:
        # Cancelled alert cannot be accepted or resolved
        created = (await client.post("/api/alerts", json={"trigger_type": "help_button"})).json()
        cid = created["id"]
        assert (await client.post(f"/api/alerts/{cid}/cancel")).json()["status"] == "Cancelled"
        assert (
            await client.post(
                f"/api/alerts/{cid}/accept",
                json={"actor_name": "Suman", "actor_role": "Family"},
            )
        ).json()["status"] == "Cancelled"
        assert (
            await client.post(
                f"/api/alerts/{cid}/resolve",
                json={"actor_name": "Suman", "actor_role": "Family"},
            )
        ).json()["status"] == "Cancelled"

        # Accepted alert cannot be cancelled
        created2 = (await client.post("/api/alerts", json={"trigger_type": "help_button"})).json()
        aid = created2["id"]
        assert (
            await client.post(
                f"/api/alerts/{aid}/accept",
                json={"actor_name": "Suman", "actor_role": "Family"},
            )
        ).json()["status"] == "Accepted"
        assert (await client.post(f"/api/alerts/{aid}/cancel")).json()["status"] == "Accepted"


@pytest.mark.asyncio
async def test_hardware_register_pill_and_inactivity():
    await store.ensure_seeded()
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test", timeout=10.0) as client:
        # Register a bedside unit
        reg = await client.post(
            "/api/pendant/register",
            headers={"X-Device-Key": settings.pendant_device_key},
            json={"device_id": "ESP32-BED-01"},
        )
        assert reg.status_code == 200
        assert reg.json()["device_id"] == "ESP32-BED-01"

        devices = (await client.get("/api/pendant/devices")).json()
        assert any(d["device_id"] == "ESP32-BED-01" for d in devices)

        # Trigger due medicine then confirm via pill_opened sensor event
        due_med = (await client.post("/api/demo/trigger-medicine-reminder")).json()["medicine"]
        r = await client.post(
            "/api/pendant/event",
            headers={"X-Device-Key": settings.pendant_device_key},
            json={"device_id": "ESP32-BED-01", "event_type": "reed_open", "seq": 1},
        )
        assert r.status_code == 200
        state = (await client.get("/api/state")).json()
        updated_med = next(m for m in state["medicines"] if m["id"] == due_med["id"])
        assert updated_med["status"] == "taken"
        assert updated_med["reported_by"] == "pillbox-sensor"

        # Inactivity sensor event logs a not_well check-in
        r2 = await client.post(
            "/api/pendant/event",
            headers={"X-Device-Key": settings.pendant_device_key},
            json={"device_id": "ESP32-BED-01", "event_type": "pir_idle", "seq": 2},
        )
        assert r2.status_code == 200
        state2 = (await client.get("/api/state")).json()
        assert state2["checkins"][0]["status"] == "not_well"


@pytest.mark.asyncio
async def test_elder_medicine_crud_and_dtmf_accept():
    await store.ensure_seeded()
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test", timeout=10.0) as client:
        # Update elder contact
        patched = await client.patch("/api/elder", json={"family_name": "Anita Devi"})
        assert patched.status_code == 200
        assert patched.json()["family_name"] == "Anita Devi"

        # Add & delete medicine
        created_med = await client.post(
            "/api/medicines",
            json={
                "name": "Vitamin D",
                "dosage": "1 capsule",
                "instruction": "After lunch",
                "scheduled_time": "13:30",
            },
        )
        assert created_med.status_code == 200
        med_id = created_med.json()["id"]

        deleted = await client.delete(f"/api/medicines/{med_id}")
        assert deleted.status_code == 200
        assert deleted.json()["status"] == "deleted"

        # DTMF press-1 accept
        alert = (await client.post("/api/alerts", json={"trigger_type": "help_button"})).json()
        ignored = await client.post(f"/api/alerts/{alert['id']}/dtmf-accept", json={"Digits": "9"})
        assert ignored.status_code == 200
        assert ignored.json()["status"] == "ignored"

        accepted = await client.post(
            f"/api/alerts/{alert['id']}/dtmf-accept",
            json={"Digits": "1", "actor_name": "Anita Devi", "actor_role": "Family"},
        )
        assert accepted.status_code == 200
        assert accepted.json()["status"] == "Accepted"


@pytest.mark.asyncio
async def test_webhook_notifier_marks_real_delivery(monkeypatch):
    from app.models import SimulatedNotification
    from app.notifier import dispatch_notification

    sent_payloads = []

    class FakeResp:
        def raise_for_status(self):
            return None

    class FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return None

        async def post(self, url, **kwargs):
            sent_payloads.append((url, kwargs.get("json")))
            return FakeResp()

    monkeypatch.setattr(settings, "notification_webhook_url", "https://notify.example.com/hook")
    monkeypatch.setattr(httpx, "AsyncClient", FakeClient)

    notif = SimulatedNotification(
        level=1,
        target_role="Family",
        target_name="Suman",
        target_phone="+919831144556",
        channel="Voice Call + SMS",
        message="Help needed",
        timestamp="2026-12-16T00:00:00Z",
        simulated=True,
    )
    result = await dispatch_notification(notif, "alt-test")
    assert result.simulated is False
    assert len(sent_payloads) == 1
    assert sent_payloads[0][0] == "https://notify.example.com/hook"


@pytest.mark.asyncio
async def test_plain_text_ino_ntfy_payloads():
    await store.ensure_seeded()
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test", timeout=10.0) as client:
        # Heartbeat from ESP32-C3 INO (ntfy-style plain text + Title header)
        hb = await client.post(
            "/api/pendant/event",
            params={"device_key": settings.pendant_device_key},
            headers={"Title": "Heartbeat"},
            content="Bed-12 OK. Battery 4.00 V",
        )
        assert hb.status_code == 200
        assert hb.json()["device_id"] == "Bed-12"
        assert hb.json()["event_type"] == "heartbeat"
        assert hb.json()["battery_voltage"] == 4.0

        # Fall alert from ESP32-C3 INO
        fall = await client.post(
            "/api/pendant/event",
            params={"device_key": settings.pendant_device_key},
            headers={"Title": "Fall detected"},
            content="Bed-12 fall detected! Battery 3.85 V",
        )
        assert fall.status_code == 200
        assert fall.json()["device_id"] == "Bed-12"
        assert fall.json()["event_type"] == "fall"
        assert fall.json()["alert_id"] is not None


@pytest.mark.asyncio
async def test_ntfy_bridge_and_alarm_cancel():
    from app.ntfy_bridge import process_ntfy_event

    await store.ensure_seeded()
    assert await process_ntfy_event({"event": "keepalive"}) is None

    res = await process_ntfy_event(
        {
            "id": "ntfy-msg-1",
            "event": "message",
            "title": "FALL DETECTED",
            "message": "Bed-12: FALL detected, no response in 15 s. Battery 3.85 V",
        }
    )
    assert res is not None
    assert res["status"] == "accepted"
    assert res["device_id"] == "Bed-12"
    assert res["event_type"] == "fall"
    assert res["alert_id"] is not None

    # Duplicate ntfy message ID ignored
    dup = await process_ntfy_event(
        {
            "id": "ntfy-msg-1",
            "event": "message",
            "title": "FALL DETECTED",
            "message": "Bed-12: FALL detected, no response in 15 s. Battery 3.85 V",
        }
    )
    assert dup is not None
    assert dup["status"] == "ignored_duplicate"

    # Alarm cancelled from INO cancels the active fall alert
    cancel_res = await process_ntfy_event(
        {
            "id": "ntfy-msg-2",
            "event": "message",
            "title": "Alarm cancelled",
            "message": "Bed-12: patient pressed cancel.",
        }
    )
    assert cancel_res is not None
    assert cancel_res["event_type"] == "alarm_cancelled"
    alert = await store.get_alert(res["alert_id"])
    assert alert is not None
    assert alert.status == "Cancelled"


@pytest.mark.asyncio
async def test_sse_broadcaster_event_ids_and_replay():
    from app.events import EventBroadcaster

    eb = EventBroadcaster(history_size=5)
    q = eb.subscribe()
    try:
        await eb.publish("alert_created", {"n": 1})
        await eb.publish("alert_updated", {"n": 2})

        msg1 = q.get_nowait()
        msg2 = q.get_nowait()
        assert msg1.startswith("id: 1\nevent: alert_created\n")
        assert msg2.startswith("id: 2\nevent: alert_updated\n")

        missed = eb.replay_since(1)
        assert len(missed) == 1
        assert "id: 2\n" in missed[0]
    finally:
        eb.unsubscribe(q)


if __name__ == "__main__":
    url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8011"

    async def _main():
        async with httpx.AsyncClient(base_url=url, timeout=10.0) as client:
            await run_api_checks(client)
        print("ALL API INTEGRATION ASSERTIONS PASSED")

    asyncio.run(_main())
