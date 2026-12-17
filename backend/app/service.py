import asyncio
import logging
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Optional
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import httpx

from app.config import settings
from app.events import broadcaster
from app.models import (
    AlertRecord,
    AlertTrigger,
    DemoStateResponse,
    MedicineItem,
    PendantDevice,
    PendantEventRecord,
    SimulatedNotification,
)
from app.notifier import dispatch_notification
from app.pendant_adapter import normalize_pendant_payload
from app.storage import now_iso, now_utc, store

logger = logging.getLogger("sevasathi")
_pending_tasks: set[asyncio.Task[Any]] = set()
_dedup_inflight: set[str] = set()


def _on_background_task_done(task: asyncio.Task[Any]) -> None:
    _pending_tasks.discard(task)
    if not task.cancelled():
        exc = task.exception()
        if exc is not None:
            logger.exception("Background alert notification task failed", exc_info=exc)

TRIGGER_LABELS: dict[str, str] = {
    "help_button": "Bedside HELP button pressed",
    "fall_detected": "Fall detected by pendant",
    "pendant_sos": "Pendant SOS button pressed",
    "not_well_checkin": "Elder reported 'Not well' in check-in",
}


def _parse_iso(ts: Optional[str]) -> Optional[datetime]:
    if not ts:
        return None
    try:
        dt = datetime.fromisoformat(ts.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except ValueError:
        return None


def _build_notification(level: int, elder: Any, trigger_type: str, is_test: bool) -> SimulatedNotification:
    label = TRIGGER_LABELS.get(trigger_type, trigger_type)
    test_tag = "[TEST] " if is_test else ""

    if level == 1:
        return SimulatedNotification(
            level=1,
            target_role="Family",
            target_name=elder.family_name,
            target_phone=elder.family_phone,
            channel="Voice Call + SMS",
            message=f"Simulated Voice Call & SMS to {elder.family_name} ({elder.family_relation}): {test_tag}{label} for {elder.name}. Press 1 to accept.",
            timestamp=now_iso(),
            simulated=True,
        )
    if level == 2:
        return SimulatedNotification(
            level=2,
            target_role="Care Partner",
            target_name=elder.care_partner_name,
            target_phone=elder.care_partner_phone,
            channel="Voice Call + SMS",
            message=f"Simulated Escalation (Level 2) Voice Call & SMS to {elder.care_partner_name} ({elder.care_partner_role}): {test_tag}{label} for {elder.name}. No family response within {settings.escalation_step_seconds}s.",
            timestamp=now_iso(),
            simulated=True,
        )
    return SimulatedNotification(
        level=3,
        target_role="Doctor",
        target_name=elder.doctor_name,
        target_phone=elder.doctor_phone,
        channel="Voice Call + SMS",
        message=f"Simulated Escalation (Level 3) Voice Call & SMS to {elder.doctor_name} ({elder.doctor_clinic}): {test_tag}{label} for {elder.name}. Emergency advisory: call 108/112 if unreachable.",
        timestamp=now_iso(),
        simulated=True,
    )


async def build_state() -> DemoStateResponse:
    elder, medicines, checkins, alerts, pendant, pendant_events = await asyncio.gather(
        store.get_elder(),
        store.list_medicines(),
        store.list_checkins(),
        store.list_alerts(),
        store.get_pendant(),
        store.list_pendant_events(),
    )

    active_med = next((m.id for m in medicines if m.status == "due"), None)

    return DemoStateResponse(
        backend_mode="supabase" if store.mode == "supabase" else "sqlite_demo",
        demo_mode=settings.demo_mode,
        escalation_step_seconds=settings.escalation_step_seconds,
        pendant_offline_seconds=settings.pendant_offline_seconds,
        elder=elder,
        medicines=medicines,
        active_reminder_medicine_id=active_med,
        checkins=checkins,
        alerts=alerts,
        pendant=pendant,
        pendant_events=pendant_events,
    )


async def broadcast_state(event_name: str = "state_updated") -> None:
    state = await build_state()
    await broadcaster.publish(event_name, state.model_dump())


async def _notify_level_one_shortly(alert_id: str) -> None:
    await asyncio.sleep(0.35)
    alert = await store.get_alert(alert_id)
    if not alert or alert.status != "Created":
        return
    elder = await store.get_elder()
    notif = await dispatch_notification(
        _build_notification(1, elder, alert.trigger_type, alert.is_test),
        alert.id,
    )
    alert.status = "Notified"
    alert.escalation_level = 1
    alert.next_escalation_at = (now_utc() + timedelta(seconds=settings.escalation_step_seconds)).isoformat()
    alert.notifications.append(notif)
    await store.update_alert(alert)
    await broadcast_state("alert_updated")


async def trigger_alert(trigger_type: AlertTrigger, is_test: bool = False) -> AlertRecord:
    alert = AlertRecord(
        id=f"alt-{uuid.uuid4().hex[:8]}",
        elder_id="elder-1",
        trigger_type=trigger_type,
        is_test=is_test,
        status="Created",
        escalation_level=1,
        next_escalation_at=None,
        notifications=[],
        created_at=now_iso(),
    )
    await store.insert_alert(alert)
    await broadcast_state("alert_created")
    task = asyncio.create_task(_notify_level_one_shortly(alert.id))
    _pending_tasks.add(task)
    task.add_done_callback(_on_background_task_done)
    return alert


async def accept_alert(alert_id: str, actor_name: str, actor_role: str) -> Optional[AlertRecord]:
    alert = await store.get_alert(alert_id)
    if not alert:
        return None
    if alert.status not in ("Created", "Notified"):
        return alert

    alert.status = "Accepted"
    alert.accepted_by_name = actor_name
    alert.accepted_by_role = actor_role
    alert.accepted_at = now_iso()
    alert.next_escalation_at = None
    alert.notifications.append(
        SimulatedNotification(
            level=alert.escalation_level,
            target_role="Elder Bedside Unit",
            target_name="Kamala Devi",
            target_phone="",
            channel="Bedside Voice + Screen",
            message=f"Simulated confirmation: Accepted by {actor_name} ({actor_role}). Bedside unit updated to 'Help is coming'.",
            timestamp=now_iso(),
            simulated=True,
        )
    )
    await store.update_alert(alert)
    await broadcast_state("alert_updated")
    return alert


async def resolve_alert(alert_id: str, actor_name: str, actor_role: str) -> Optional[AlertRecord]:
    alert = await store.get_alert(alert_id)
    if not alert:
        return None
    if alert.status not in ("Created", "Notified", "Accepted"):
        return alert

    alert.status = "Resolved"
    alert.resolved_by_name = actor_name
    alert.resolved_by_role = actor_role
    alert.resolved_at = now_iso()
    alert.next_escalation_at = None
    await store.update_alert(alert)
    await broadcast_state("alert_updated")
    return alert


async def cancel_alert(alert_id: str) -> Optional[AlertRecord]:
    alert = await store.get_alert(alert_id)
    if not alert:
        return None
    if alert.status not in ("Created", "Notified"):
        return alert

    alert.status = "Cancelled"
    alert.next_escalation_at = None
    await store.update_alert(alert)
    await broadcast_state("alert_updated")
    return alert


async def trigger_medicine_reminder_now() -> MedicineItem:
    medicines = await store.list_medicines()
    target = next((m for m in medicines if m.status == "due"), None)
    if not target:
        target = next((m for m in medicines if m.status in ("upcoming", "snoozed")), None)
    if not target:
        # Cycle first medicine back to due if all were already marked taken in demo
        target = medicines[0]
        target.taken_at = None
        target.reported_by = None

    target.status = "due"
    target.snoozed_until = None
    target.due_at = now_iso()
    await store.update_medicine(target)
    await broadcast_state("medicine_reminder")
    return target


async def handle_medicine_action(med_id: str, action: str, snooze_minutes: int = 5) -> Optional[MedicineItem]:
    med = await store.get_medicine(med_id)
    if not med:
        return None

    if action == "taken":
        med.status = "taken"
        med.reported_by = "user-reported"
        med.taken_at = now_iso()
        med.snoozed_until = None
        med.due_at = None
    elif action == "missed":
        med.status = "missed"
        med.reported_by = "user-reported"
        med.taken_at = now_iso()
        med.snoozed_until = None
        med.due_at = None
    elif action == "snooze":
        med.status = "snoozed"
        med.snoozed_until = (now_utc() + timedelta(minutes=snooze_minutes)).isoformat()
        med.due_at = None

    await store.update_medicine(med)
    await broadcast_state("medicine_updated")
    return med


async def process_pendant_payload(raw_payload: dict[str, Any]) -> dict[str, Any]:
    normalized = normalize_pendant_payload(raw_payload)
    dedup_key = normalized.dedup_key

    if dedup_key in _dedup_inflight or await store.has_pendant_dedup_key(dedup_key):
        return {
            "status": "ignored_duplicate",
            "dedup_key": dedup_key,
            "device_id": normalized.device_id,
        }

    _dedup_inflight.add(dedup_key)
    try:
        now = now_iso()
        event_record = PendantEventRecord(
            id=f"pev-{uuid.uuid4().hex[:8]}",
            device_id=normalized.device_id,
            dedup_key=dedup_key,
            event_type=normalized.event_type,
            is_test=normalized.is_test,
            battery_voltage=normalized.battery_voltage,
            raw_payload=normalized.raw_payload,
            created_at=now,
        )
        await store.insert_pendant_event(event_record)
    finally:
        _dedup_inflight.discard(dedup_key)

    existing_device = await store.get_pendant_by_id(normalized.device_id)
    # Battery voltage is shown ONLY if the pendant sends it.
    # If this message omits battery_voltage, preserve whatever was sent earlier only if not reset,
    # or update when present. If never sent, stays None.
    battery_v = (
        normalized.battery_voltage
        if normalized.battery_voltage is not None
        else (existing_device.battery_voltage if existing_device else None)
    )

    msg_label = f"{normalized.event_type}{' (TEST)' if normalized.is_test else ''}"
    updated_device = PendantDevice(
        device_id=normalized.device_id,
        elder_id="elder-1",
        is_online=True,
        last_seen_at=now,
        last_message_type=msg_label,
        last_message_at=now,
        last_payload=normalized.raw_payload,
        battery_voltage=battery_v,
    )
    await store.upsert_pendant(updated_device)

    created_alert: Optional[AlertRecord] = None
    if normalized.event_type == "fall":
        created_alert = await trigger_alert("fall_detected", is_test=normalized.is_test)
    elif normalized.event_type == "sos":
        created_alert = await trigger_alert("pendant_sos", is_test=normalized.is_test)
    elif normalized.event_type == "pill_opened":
        medicines = await store.list_medicines()
        due_med = next((m for m in medicines if m.status == "due"), None)
        if due_med:
            due_med.status = "taken"
            due_med.reported_by = "pillbox-sensor"
            due_med.taken_at = now
            due_med.snoozed_until = None
            due_med.due_at = None
            await store.update_medicine(due_med)
        await broadcast_state("medicine_updated")
    elif normalized.event_type == "inactivity":
        await store.insert_checkin(
            "not_well",
            "checkin_card",
            "No daytime movement detected by sensor",
        )
        await broadcast_state("checkin_created")
    elif normalized.event_type == "alarm_cancelled":
        alerts = await store.list_alerts()
        latest_active = next(
            (a for a in alerts if a.status in ("Created", "Notified") and a.trigger_type in ("fall_detected", "pendant_sos")),
            None,
        )
        if latest_active:
            await cancel_alert(latest_active.id)
        else:
            await broadcast_state("pendant_updated")
    else:
        await broadcast_state("pendant_updated")

    return {
        "status": "accepted",
        "event_id": event_record.id,
        "device_id": normalized.device_id,
        "event_type": normalized.event_type,
        "is_test": normalized.is_test,
        "battery_voltage": updated_device.battery_voltage,
        "alert_id": created_alert.id if created_alert else None,
    }


async def background_watcher_loop() -> None:
    """Runs escalation timers, pendant offline timeouts, and snoozed medicine reminders."""
    backoff_seconds = 1.0
    while True:
        try:
            now = now_utc()
            changed = False

            # 1. Alert 30-second escalation timers
            alerts = await store.list_alerts()
            elder: Optional[Any] = None
            for alert in alerts:
                if alert.status == "Notified" and alert.next_escalation_at:
                    due_at = _parse_iso(alert.next_escalation_at)
                    if due_at and now >= due_at:
                        if elder is None:
                            elder = await store.get_elder()
                        if alert.escalation_level < 3:
                            alert.escalation_level += 1
                            notif = await dispatch_notification(
                                _build_notification(alert.escalation_level, elder, alert.trigger_type, alert.is_test),
                                alert.id,
                            )
                            alert.notifications.append(notif)
                            if alert.escalation_level < 3:
                                alert.next_escalation_at = (
                                    now + timedelta(seconds=settings.escalation_step_seconds)
                                ).isoformat()
                            else:
                                alert.next_escalation_at = None
                            await store.update_alert(alert)
                            changed = True

            # 2. Pendant offline timeout (all registered devices)
            for pendant in await store.list_pendants():
                if pendant.is_online and pendant.last_seen_at:
                    last_seen = _parse_iso(pendant.last_seen_at)
                    if last_seen and (now - last_seen).total_seconds() >= settings.pendant_offline_seconds:
                        pendant.is_online = False
                        await store.upsert_pendant(pendant)
                        changed = True

            # 3. Scheduled & snoozed medicine reminders
            medicines = await store.list_medicines()
            try:
                tz = ZoneInfo(settings.default_timezone)
            except ZoneInfoNotFoundError:
                tz = timezone.utc
            local_hhmm = datetime.now(tz).strftime("%H:%M")
            med_triggered = False
            for med in medicines:
                if med.status == "upcoming" and med.scheduled_time == local_hhmm:
                    med.status = "due"
                    med.due_at = now.isoformat()
                    await store.update_medicine(med)
                    med_triggered = True
                elif med.status == "snoozed" and med.snoozed_until:
                    wake_at = _parse_iso(med.snoozed_until)
                    if wake_at and now >= wake_at:
                        med.status = "due"
                        med.snoozed_until = None
                        med.due_at = now.isoformat()
                        await store.update_medicine(med)
                        med_triggered = True
                elif med.status == "due" and med.due_at:
                    due_since = _parse_iso(med.due_at)
                    if due_since and (now - due_since).total_seconds() >= settings.medicine_missed_minutes * 60:
                        med.status = "missed"
                        med.reported_by = "auto-timeout"
                        med.due_at = None
                        await store.update_medicine(med)
                        changed = True

            if med_triggered:
                await broadcast_state("medicine_reminder")
            elif changed:
                await broadcast_state("state_updated")
            backoff_seconds = 1.0
        except httpx.HTTPError as exc:
            backoff_seconds = min(30.0, max(2.0, backoff_seconds * 2.0))
            logger.warning(
                "Background watcher network error (%s); retrying in %.0fs",
                type(exc).__name__,
                backoff_seconds,
            )
            await asyncio.sleep(backoff_seconds)
            continue
        except Exception as exc:
            logger.exception("Background watcher error: %s", exc)

        await asyncio.sleep(1.0)
