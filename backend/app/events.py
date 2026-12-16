import asyncio
import json
from collections import deque
from typing import Any


class EventBroadcaster:
    """In-process SSE pub/sub with event IDs and replay buffer for reconnects."""

    def __init__(self, history_size: int = 25) -> None:
        self._subscribers: set[asyncio.Queue[str]] = set()
        self._seq: int = 0
        self._history: deque[tuple[int, str]] = deque(maxlen=history_size)

    def subscribe(self) -> asyncio.Queue[str]:
        queue: asyncio.Queue[str] = asyncio.Queue(maxsize=50)
        self._subscribers.add(queue)
        return queue

    def unsubscribe(self, queue: asyncio.Queue[str]) -> None:
        self._subscribers.discard(queue)

    def replay_since(self, last_event_id: int) -> list[str]:
        return [msg for seq, msg in self._history if seq > last_event_id]

    async def publish(self, event_type: str, payload: dict[str, Any]) -> None:
        self._seq += 1
        message = f"id: {self._seq}\nevent: {event_type}\ndata: {json.dumps(payload)}\n\n"
        self._history.append((self._seq, message))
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
