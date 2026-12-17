"""JWT and bearer-token authentication helpers for SevaSathi."""

import base64
import hashlib
import hmac
import json
import time
from typing import Any, Optional

from fastapi import Header, HTTPException, Query

from app.config import settings


def _b64url_decode(segment: str) -> bytes:
    padding = "=" * (-len(segment) % 4)
    return base64.urlsafe_b64decode(segment + padding)


def verify_hs256_jwt(token: str, secret: str) -> dict[str, Any]:
    """Verify an HS256 JWT (e.g., Supabase Auth access token) without external deps."""
    parts = token.split(".")
    if len(parts) != 3:
        raise ValueError("Invalid JWT structure")
    header_b64, payload_b64, sig_b64 = parts

    signing_input = f"{header_b64}.{payload_b64}".encode("utf-8")
    expected_sig = hmac.new(secret.encode("utf-8"), signing_input, hashlib.sha256).digest()
    actual_sig = _b64url_decode(sig_b64)
    if not hmac.compare_digest(expected_sig, actual_sig):
        raise ValueError("Invalid JWT signature")

    payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
    exp = payload.get("exp")
    if isinstance(exp, (int, float)) and time.time() > float(exp):
        raise ValueError("JWT expired")
    return payload


def require_auth(
    authorization: Optional[str] = Header(default=None),
    token: Optional[str] = Query(default=None),
) -> dict[str, Any]:
    """Enforce bearer token or JWT when AUTH_REQUIRED=true."""
    if not settings.auth_required:
        return {"role": "demo"}

    raw_token = ""
    if authorization and authorization.lower().startswith("bearer "):
        raw_token = authorization[7:].strip()
    elif token:
        raw_token = token.strip()

    if not raw_token:
        raise HTTPException(status_code=401, detail="Missing authentication token")

    if settings.api_auth_token.strip() and hmac.compare_digest(raw_token, settings.api_auth_token.strip()):
        return {"role": "api_token"}

    if settings.supabase_jwt_secret.strip():
        try:
            return verify_hs256_jwt(raw_token, settings.supabase_jwt_secret.strip())
        except Exception as exc:
            raise HTTPException(status_code=401, detail=f"Invalid token: {exc}") from exc

    raise HTTPException(status_code=401, detail="Invalid authentication token")


def verify_twilio_signature(url: str, params: dict[str, Any], signature: str, auth_token: str) -> bool:
    """Verify Twilio X-Twilio-Signature (HMAC-SHA1 base64 of URL + sorted params)."""
    if not signature or not auth_token:
        return False
    data = url + "".join(f"{k}{params[k]}" for k in sorted(params.keys()))
    digest = hmac.new(auth_token.encode("utf-8"), data.encode("utf-8"), hashlib.sha1).digest()
    expected = base64.b64encode(digest).decode("ascii")
    return hmac.compare_digest(expected, signature.strip())
