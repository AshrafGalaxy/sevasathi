import asyncio
import json

import pytest

from app import ntfy_bridge
from app.config import settings
from app.events import broadcaster
from app.main import events_stream


class _FakeRequest:
    def __init__(self, max_checks: int = 2) -> None:
        self._checks = 0
        self._max_checks = max_checks

    async def is_disconnected(self) -> bool:
        self._checks += 1
        return self._checks > self._max_checks


@pytest.mark.asyncio
async def test_events_stream_snapshot_broadcast_and_replay():
    req = _FakeRequest(max_checks=1)
    resp = await events_stream(req, last_event_id=None)
    gen = resp.body_iterator

    first_chunk = await gen.__anext__()
    assert first_chunk.startswith("event: state_updated\ndata: ")
    payload = json.loads(first_chunk.split("data: ", 1)[1].strip())
    assert payload["elder"]["name"] == "Kamala Devi"

    await broadcaster.publish("alert_created", {"reason": "test_sse"})
    second_chunk = await gen.__anext__()
    assert "event: alert_created\n" in second_chunk
    assert '"reason": "test_sse"' in second_chunk

    with pytest.raises(StopAsyncIteration):
        await gen.__anext__()

    # Verify Last-Event-ID replays missed events instead of full snapshot
    await broadcaster.publish("alert_updated", {"seq": "next"})
    replay_req = _FakeRequest(max_checks=0)
    replay_resp = await events_stream(replay_req, last_event_id="0")
    replay_chunks = [chunk async for chunk in replay_resp.body_iterator]
    assert any("event: alert_updated" in chunk for chunk in replay_chunks)


@pytest.mark.asyncio
async def test_ntfy_listener_loop_reconnects_after_error(monkeypatch):
    monkeypatch.setattr(settings, "ntfy_topic_url", "https://ntfy.sh/sevasathi-test")
    sleep_calls: list[float] = []
    processed: list[dict] = []

    async def fake_sleep(seconds: float) -> None:
        sleep_calls.append(seconds)

    async def fake_process(event: dict) -> None:
        processed.append(event)

    class _FakeStreamResp:
        def __init__(self, lines: list[str]) -> None:
            self._lines = lines

        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, exc, tb):
            return False

        def raise_for_status(self) -> None:
            return None

        async def aiter_lines(self):
            for line in self._lines:
                yield line

    attempts = 0

    class _FakeAsyncClient:
        def __init__(self, *args, **kwargs) -> None:
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, exc, tb):
            return False

        def stream(self, method: str, url: str):
            nonlocal attempts
            attempts += 1
            if attempts == 1:
                raise RuntimeError("transient connection drop")
            if attempts == 2:
                frame = json.dumps(
                    {"event": "message", "id": "ntfy-1", "title": "SOS", "message": "HELP"}
                )
                return _FakeStreamResp([frame])
            raise asyncio.CancelledError()

    monkeypatch.setattr(ntfy_bridge.asyncio, "sleep", fake_sleep)
    monkeypatch.setattr(ntfy_bridge, "process_ntfy_event", fake_process)
    monkeypatch.setattr(ntfy_bridge.httpx, "AsyncClient", _FakeAsyncClient)

    with pytest.raises(asyncio.CancelledError):
        await ntfy_bridge.ntfy_listener_loop()

    assert sleep_calls == [5.0]
    assert len(processed) == 1
    assert processed[0]["id"] == "ntfy-1"
