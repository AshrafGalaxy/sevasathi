import asyncio
import json
from typing import Any


class EventBroadcaster:
    """Simple in-process SSE pub/sub for live updates across all open tabs."""

    def __init__(self) -> None:
        self._subscribers: set[asyncio.Queue[str]] = set()

    def subscribe(self) -> asyncio.Queue[str]:
        queue: asyncio.Queue[str] = asyncio.Queue(maxsize=50)
        self._subscribers.add(queue)
        return queue

    def unsubscribe(self, queue: asyncio.Queue[str]) -> None:
        self._subscribers.discard(queue)

    async def publish(self, event_type: str, payload: dict[str, Any]) -> None:
        message = f"event: {event_type}\ndata: {json.dumps(payload)}\n\n"
        stale: list[asyncio.Queue[str]] = []
        for queue in list(self._subscribers):
            try:
                if queue.full():
                    try:
                        queue.get_nowait()
                    except asyncio.QueueEmpty:
                        pass
                queue.put_nowait(message)
            except Exception:
                stale.append(queue)
        for queue in stale:
            self._subscribers.discard(queue)


broadcaster = EventBroadcaster()
