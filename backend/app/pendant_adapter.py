"""
Pendant Message Adapter
-----------------------
The real hardware pendant's JSON message format is not final yet.
All payload parsing and field mapping lives in this single module so the
hardware team's schema changes only require updating `normalize_pendant_payload`.
"""

import hashlib
import json
import re
import time
from typing import Any, Optional

from app.models import NormalizedPendantEvent, PendantEventType

EVENT_TYPE_ALIASES: dict[str, PendantEventType] = {
    "fall": "fall",
    "fall_detected": "fall",
    "fall_alert": "fall",
    "freefall": "fall",
    "heartbeat": "heartbeat",
    "hb": "heartbeat",
    "ping": "heartbeat",
    "keepalive": "heartbeat",
    "status": "heartbeat",
    "sos": "sos",
    "button": "sos",
    "help": "sos",
    "panic": "sos",
    "pill_opened": "pill_opened",
    "pill": "pill_opened",
    "medicine_taken": "pill_opened",
    "reed_open": "pill_opened",
    "low_battery": "low_battery",
    "battery_low": "low_battery",
    "power_cut": "low_battery",
    "inactivity": "inactivity",
    "no_motion": "inactivity",
    "pir_idle": "inactivity",
    "alarm_cancelled": "alarm_cancelled",
    "cancelled": "alarm_cancelled",
    "cancel": "alarm_cancelled",
}


def _first_present(payload: dict[str, Any], keys: tuple[str, ...]) -> Any:
    for key in keys:
        if key in payload and payload[key] is not None and payload[key] != "":
            return payload[key]
    return None


def _parse_battery_voltage(payload: dict[str, Any]) -> Optional[float]:
    """Return battery voltage in Volts ONLY if the pendant explicitly sent it."""
    raw_v = _first_present(payload, ("battery_v", "battery_voltage", "batteryVoltage", "vbat", "voltage"))
    if raw_v is not None:
        try:
            val = float(raw_v)
            # If someone sends millivolts under a voltage key (e.g. 3850), convert to Volts.
            if val > 20.0:
                val = val / 1000.0
            return round(val, 2)
        except (TypeError, ValueError):
            return None

    raw_mv = _first_present(payload, ("battery_mv", "batteryMv", "vbat_mv"))
    if raw_mv is not None:
        try:
            return round(float(raw_mv) / 1000.0, 2)
        except (TypeError, ValueError):
            return None

    return None


def _parse_bool(value: Any) -> bool:
    """Parse booleans safely, treating 'false', '0', 'no', 'off' strings as False."""
    if isinstance(value, bool):
        return value
    if value is None:
        return False
    if isinstance(value, (int, float)):
        return value != 0
    if isinstance(value, str):
        normalized = value.strip().lower()
        if normalized in ("", "false", "0", "no", "n", "off", "null", "none"):
            return False
        if normalized in ("true", "1", "yes", "y", "on"):
            return True
    return bool(value)


def normalize_pendant_payload(payload: dict[str, Any]) -> NormalizedPendantEvent:
    device_id = str(
        _first_present(payload, ("device_id", "deviceId", "dev_id", "id")) or "SS-PND-001"
    ).strip()

    raw_type = str(
        _first_present(payload, ("event_type", "type", "event", "msg_type", "kind")) or ""
    ).strip().lower()
    if raw_type not in EVENT_TYPE_ALIASES:
        supported = ", ".join(sorted(set(EVENT_TYPE_ALIASES.values())))
        raise ValueError(f"Unsupported pendant event type '{raw_type}'. Expected one of: {supported}")
    event_type = EVENT_TYPE_ALIASES[raw_type]

    is_test = _parse_bool(_first_present(payload, ("is_test", "test", "simulated")))
    battery_voltage = _parse_battery_voltage(payload)

    # Deduplication key:
    # 1) Prefer explicit message/event ID or sequence number from firmware.
    # 2) Otherwise use device timestamp if provided.
    # 3) Otherwise bucket identical payloads in a 5-second window to ignore accidental retries.
    explicit_id = _first_present(payload, ("event_id", "msg_id", "message_id", "seq", "sequence"))
    explicit_ts = _first_present(payload, ("timestamp", "ts", "sent_at"))
    if explicit_id is not None:
        dedup_key = f"id:{device_id}:{explicit_id}"
    elif explicit_ts is not None:
        dedup_key = f"ts:{device_id}:{event_type}:{explicit_ts}"
    else:
        bucket = int(time.time() // 5)
        canonical = json.dumps(
            {
                "device_id": device_id,
                "event_type": event_type,
                "is_test": is_test,
                "battery_voltage": battery_voltage,
                "bucket": bucket,
            },
            sort_keys=True,
        )
        digest = hashlib.sha256(canonical.encode("utf-8")).hexdigest()[:16]
        dedup_key = f"win:{device_id}:{digest}"

    return NormalizedPendantEvent(
        device_id=device_id,
        event_type=event_type,
        dedup_key=dedup_key,
        is_test=is_test,
        battery_voltage=battery_voltage,
        raw_payload=payload,
    )


def parse_text_pendant_payload(
    body_text: str,
    title: Optional[str] = None,
    event_id: Optional[str] = None,
) -> dict[str, Any]:
    """Convert plain-text / ntfy-style HTTP payloads (e.g., from Arduino/ESP32) into a dict."""
    combined = f"{title or ''} {body_text}".strip()
    lower = combined.lower()

    if "cancel" in lower:
        event_type = "alarm_cancelled"
    elif "online" in lower or "started" in lower or "heartbeat" in lower:
        event_type = "heartbeat"
    elif "sos" in lower or "panic" in lower:
        event_type = "sos"
    elif "fall" in lower:
        event_type = "fall"
    elif "low battery" in lower or "battery_low" in lower or "power_cut" in lower:
        event_type = "low_battery"
    elif "pill" in lower or "reed" in lower:
        event_type = "pill_opened"
    elif "inactivity" in lower or "no motion" in lower:
        event_type = "inactivity"
    else:
        event_type = "heartbeat"

    device_match = re.match(r"^([A-Za-z0-9_-]{2,32})(?:\s|:)", body_text.strip())
    device_id = device_match.group(1) if device_match else "SS-PND-001"

    batt_match = re.search(r"(\d+(?:\.\d+)?)\s*v\b", lower)
    payload: dict[str, Any] = {
        "device_id": device_id,
        "event_type": event_type,
        "raw_text": body_text.strip(),
    }
    if title:
        payload["title"] = title
    if event_id:
        payload["event_id"] = event_id
    if batt_match:
        payload["battery_v"] = float(batt_match.group(1))
    return payload
