"""Background ntfy JSON stream bridge so unmodified INO firmware works via ntfy.sh."""

import asyncio
import json
import logging
from typing import Any, Optional

import httpx

from app.config import settings
from app.pendant_adapter import parse_text_pendant_payload
from app.service import process_pendant_payload

logger = logging.getLogger("sevasathi")


async def process_ntfy_event(event: dict[str, Any]) -> Optional[dict[str, Any]]:
    """Process a single ntfy JSON frame if it represents a device message."""
    if event.get("event") != "message":
        return None
    message = str(event.get("message") or "").strip()
    if not message:
        return None
    title = str(event.get("title") or "").strip() or None
    event_id = str(event.get("id") or "").strip() or None
    payload = parse_text_pendant_payload(message, title=title, event_id=event_id)
    return await process_pendant_payload(payload)


async def ntfy_listener_loop() -> None:
    """Subscribe to `{NTFY_TOPIC_URL}/json` and forward incoming device messages."""
    topic_url = settings.ntfy_topic_url.strip().rstrip("/")
    if not topic_url:
        return
    stream_url = f"{topic_url}/json"

    while True:
        try:
            async with httpx.AsyncClient(timeout=None) as client:
                async with client.stream("GET", stream_url) as resp:
                    resp.raise_for_status()
                    async for line in resp.aiter_lines():
                        line = line.strip()
                        if not line:
                            continue
                        try:
                            frame = json.loads(line)
                        except json.JSONDecodeError:
                            continue
                        if isinstance(frame, dict):
                            await process_ntfy_event(frame)
        except asyncio.CancelledError:
            raise
        except Exception as exc:
            logger.warning("ntfy bridge reconnecting after error: %s", exc)
            await asyncio.sleep(5.0)
