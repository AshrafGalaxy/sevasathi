import base64
import hashlib
import hmac
import json
import time

import httpx
import pytest

from app.config import settings
from app.main import app
from app.ratelimit import reset_rate_limits
from app.storage import store


def _make_hs256_jwt(payload: dict, secret: str) -> str:
    def b64(data: bytes) -> str:
        return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")

    h = b64(json.dumps({"alg": "HS256", "typ": "JWT"}).encode("utf-8"))
    p = b64(json.dumps(payload).encode("utf-8"))
    sig = hmac.new(secret.encode("utf-8"), f"{h}.{p}".encode("utf-8"), hashlib.sha256).digest()
    return f"{h}.{p}.{b64(sig)}"


@pytest.mark.asyncio
async def test_jwt_and_api_token_auth(monkeypatch):
    await store.ensure_seeded()
    secret = "test-supabase-jwt-secret"
    monkeypatch.setattr(settings, "auth_required", True)
    monkeypatch.setattr(settings, "supabase_jwt_secret", secret)
    monkeypatch.setattr(settings, "api_auth_token", "static-kiosk-token")

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test", timeout=10.0) as client:
        # Missing token -> 401
        assert (await client.get("/api/state")).status_code == 401

        # Valid HS256 JWT -> 200
        valid_jwt = _make_hs256_jwt({"sub": "user-1", "exp": time.time() + 300}, secret)
        r = await client.get("/api/state", headers={"Authorization": f"Bearer {valid_jwt}"})
        assert r.status_code == 200

        # Expired JWT -> 401
        expired_jwt = _make_hs256_jwt({"sub": "user-1", "exp": time.time() - 60}, secret)
        assert (await client.get("/api/state", headers={"Authorization": f"Bearer {expired_jwt}"})).status_code == 401

        # Static API token -> 200
        r2 = await client.get("/api/state", headers={"Authorization": "Bearer static-kiosk-token"})
        assert r2.status_code == 200


@pytest.mark.asyncio
async def test_per_device_api_key():
    await store.ensure_seeded()
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test", timeout=10.0) as client:
        reg = await client.post(
            "/api/pendant/register",
            headers={"X-Device-Key": settings.pendant_device_key},
            json={"device_id": "ESP32-SEC-01", "api_key": "esp32-secret-999"},
        )
        assert reg.status_code == 200

        # Wrong key rejected
        bad = await client.post(
            "/api/pendant/event",
            headers={"X-Device-Key": "wrong-key"},
            json={"device_id": "ESP32-SEC-01", "event_type": "hb", "seq": 1},
        )
        assert bad.status_code == 401

        # Per-device key accepted
        ok = await client.post(
            "/api/pendant/event",
            headers={"X-Device-Key": "esp32-secret-999"},
            json={"device_id": "ESP32-SEC-01", "event_type": "hb", "seq": 1},
        )
        assert ok.status_code == 200
        assert ok.json()["device_id"] == "ESP32-SEC-01"


@pytest.mark.asyncio
async def test_rate_limiter_enforces_429(monkeypatch):
    await store.ensure_seeded()
    reset_rate_limits()
    monkeypatch.setattr(settings, "rate_limit_per_minute", 2)
    transport = httpx.ASGITransport(app=app)
    try:
        async with httpx.AsyncClient(transport=transport, base_url="http://test", timeout=10.0) as client:
            assert (await client.post("/api/alerts", json={"trigger_type": "help_button"})).status_code == 200
            assert (await client.post("/api/alerts", json={"trigger_type": "help_button"})).status_code == 200
            assert (await client.post("/api/alerts", json={"trigger_type": "help_button"})).status_code == 429
    finally:
        reset_rate_limits()
