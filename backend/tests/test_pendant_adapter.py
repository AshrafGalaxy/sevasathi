import pytest

from app.pendant_adapter import normalize_pendant_payload, parse_text_pendant_payload


def test_event_type_aliases():
    assert normalize_pendant_payload({"event_type": "fall_detected"}).event_type == "fall"
    assert normalize_pendant_payload({"type": "hb"}).event_type == "heartbeat"
    assert normalize_pendant_payload({"event": "panic"}).event_type == "sos"
    assert normalize_pendant_payload({"event_type": "reed_open"}).event_type == "pill_opened"
    assert normalize_pendant_payload({"event_type": "power_cut"}).event_type == "low_battery"
    assert normalize_pendant_payload({"event_type": "pir_idle"}).event_type == "inactivity"


def test_invalid_event_type_raises():
    with pytest.raises(ValueError, match="Unsupported pendant event type"):
        normalize_pendant_payload({"event_type": "unknown_signal"})


def test_boolean_string_parsing():
    ev_false = normalize_pendant_payload({"event_type": "fall", "is_test": "false"})
    ev_zero = normalize_pendant_payload({"event_type": "fall", "test": "0"})
    ev_true = normalize_pendant_payload({"event_type": "fall", "simulated": "true"})

    assert ev_false.is_test is False
    assert ev_zero.is_test is False
    assert ev_true.is_test is True


def test_battery_voltage_conversion():
    assert normalize_pendant_payload({"event_type": "heartbeat"}).battery_voltage is None
    assert normalize_pendant_payload({"event_type": "heartbeat", "battery_mv": 3850}).battery_voltage == 3.85
    assert normalize_pendant_payload({"event_type": "heartbeat", "battery_v": 3910}).battery_voltage == 3.91
    assert normalize_pendant_payload({"event_type": "heartbeat", "battery_v": 3.72}).battery_voltage == 3.72


def test_dedup_key_priority():
    by_id = normalize_pendant_payload(
        {"device_id": "D1", "event_type": "heartbeat", "event_id": "e1", "ts": 123}
    )
    by_ts = normalize_pendant_payload({"device_id": "D1", "event_type": "heartbeat", "ts": 123})
    by_win = normalize_pendant_payload({"device_id": "D1", "event_type": "heartbeat"})

    assert by_id.dedup_key == "id:D1:e1"
    assert by_ts.dedup_key == "ts:D1:heartbeat:123"
    assert by_win.dedup_key.startswith("win:D1:")


def test_parse_text_startup_online_is_heartbeat():
    parsed = parse_text_pendant_payload(
        "Bed-12 started (USB power)",
        title="Fall detector online",
        event_id="boot-1",
    )
    assert parsed["device_id"] == "Bed-12"
    assert parsed["event_type"] == "heartbeat"

    fall_parsed = parse_text_pendant_payload(
        "Bed-12: FALL detected, no response in 15 s.",
        title="FALL DETECTED",
        event_id="fall-1",
    )
    assert fall_parsed["device_id"] == "Bed-12"
    assert fall_parsed["event_type"] == "fall"
