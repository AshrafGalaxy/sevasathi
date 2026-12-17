import asyncio
from types import SimpleNamespace

import httpx
import pytest

from app import ratelimit
from app.config import settings
from app.events import EventBroadcaster
from app.main import app


@pytest.mark.asyncio
async def test_concurrent_pendant_deduplication_burst():
    transport = httpx.ASGITransport(app=app)
    headers = {"X-Device-Key": settings.pendant_device_key}
    payload = {"device_id": "pendant-burst", "event": "fall", "event_id": "dedup-burst-1", "is_test": True}

    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        responses = await asyncio.gather(
            *[client.post("/api/pendant/event", headers=headers, json=payload) for _ in range(25)]
        )
        assert all(r.status_code == 200 for r in responses)
        statuses = [r.json()["status"] for r in responses]
        assert statuses.count("accepted") == 1
        assert statuses.count("ignored_duplicate") == 24

        state = (await client.get("/api/state")).json()
        fall_alerts = [a for a in state["alerts"] if a["trigger_type"] == "fall_detected" and a["is_test"]]
        assert len(fall_alerts) == 1


@pytest.mark.asyncio
async def test_concurrent_alert_accept_and_resolve_race():
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        created = await client.post("/api/alerts", json={"trigger_type": "help_button"})
        assert created.status_code == 200
        alert_id = created.json()["id"]

        accepts = await asyncio.gather(
            *[
                client.post(
                    f"/api/alerts/{alert_id}/accept",
                    json={"actor_name": f"Responder {i}", "actor_role": "Family"},
                )
                for i in range(15)
            ]
        )
        assert all(r.status_code == 200 for r in accepts)

        resolves = await asyncio.gather(
            *[
                client.post(
                    f"/api/alerts/{alert_id}/resolve",
                    json={"actor_name": "Doctor", "actor_role": "Doctor"},
                )
                for _ in range(5)
            ],
            *[client.post(f"/api/alerts/{alert_id}/cancel") for _ in range(5)],
        )
        assert all(r.status_code == 200 for r in resolves)

        state = (await client.get("/api/state")).json()
        final_alert = next(a for a in state["alerts"] if a["id"] == alert_id)
        assert final_alert["status"] == "Resolved"


@pytest.mark.asyncio
async def test_sse_broadcaster_slow_subscriber_stress():
    eb = EventBroadcaster(history_size=25)
    queues = [eb.subscribe() for _ in range(25)]

    for i in range(120):
        await eb.publish("alert_updated", {"seq": i})

    for q in queues:
        assert q.qsize() == 50
        items = []
        while not q.empty():
            items.append(q.get_nowait())
        assert '"seq": 119' in items[-1]
        eb.unsubscribe(q)

    assert len(eb.replay_since(115)) == 5


def test_rate_limiter_prunes_stale_buckets_under_load(monkeypatch):
    ratelimit.reset_rate_limits()
    monkeypatch.setattr(settings, "rate_limit_per_minute", 5)

    now = [1000.0]
    monkeypatch.setattr(ratelimit.time, "monotonic", lambda: now[0])

    for i in range(600):
        req = SimpleNamespace(
            client=SimpleNamespace(host=f"10.0.{i // 255}.{i % 255}"),
            url=SimpleNamespace(path="/api/alerts"),
        )
        ratelimit.rate_limit_guard(req)

    # Advance past 60s window and add 450 more unique IPs -> triggers >1000 prune
    now[0] = 1100.0
    for i in range(600, 1050):
        req = SimpleNamespace(
            client=SimpleNamespace(host=f"10.1.{i // 255}.{i % 255}"),
            url=SimpleNamespace(path="/api/alerts"),
        )
        ratelimit.rate_limit_guard(req)

    assert len(ratelimit._BUCKETS) <= 450
    ratelimit.reset_rate_limits()
