import asyncio
from datetime import timedelta

from app.config import settings
from app.service import background_watcher_loop, process_pendant_payload, trigger_alert
from app.storage import now_utc, store


async def test_escalation_and_offline_timers():
    await store.reset_demo_data()

    # Speed up timers for test verification
    orig_esc = settings.escalation_step_seconds
    orig_off = settings.pendant_offline_seconds
    settings.escalation_step_seconds = 1
    settings.pendant_offline_seconds = 2

    watcher = asyncio.create_task(background_watcher_loop())
    try:
        # 1. Verify escalation Level 1 -> Level 2 -> Level 3
        alert = await trigger_alert("help_button", is_test=False)
        await asyncio.sleep(3.2)
        updated = await store.get_alert(alert.id)
        assert updated is not None
        assert updated.status == "Notified"
        assert updated.escalation_level == 3
        roles = [n.target_role for n in updated.notifications]
        assert roles == ["Family", "Care Partner", "Doctor"], f"Unexpected roles: {roles}"
        assert all(n.simulated for n in updated.notifications)

        # 2. Verify pendant online -> auto-offline after timeout
        await process_pendant_payload(
            {"device_id": "SS-PND-001", "event_type": "heartbeat", "event_id": "timer-hb-1"}
        )
        p1 = await store.get_pendant()
        assert p1.is_online is True

        await asyncio.sleep(3.2)
        p2 = await store.get_pendant()
        assert p2.is_online is False

        await store.reset_demo_data()
        print("ESCALATION & OFFLINE TIMER TESTS PASSED")
    finally:
        watcher.cancel()
        try:
            await watcher
        except asyncio.CancelledError:
            pass
        settings.escalation_step_seconds = orig_esc
        settings.pendant_offline_seconds = orig_off


async def test_medicine_auto_missed_timeout():
    await store.reset_demo_data()
    meds = await store.list_medicines()
    med = meds[0]
    med.status = "due"
    med.due_at = (now_utc() - timedelta(minutes=90)).isoformat()
    await store.update_medicine(med)

    watcher = asyncio.create_task(background_watcher_loop())
    try:
        await asyncio.sleep(1.3)
        updated = await store.get_medicine(med.id)
        assert updated is not None
        assert updated.status == "missed"
        assert updated.reported_by == "auto-timeout"
        assert updated.due_at is None
    finally:
        watcher.cancel()
        try:
            await watcher
        except asyncio.CancelledError:
            pass


if __name__ == "__main__":
    asyncio.run(test_escalation_and_offline_timers())
