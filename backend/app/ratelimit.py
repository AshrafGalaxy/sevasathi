"""Simple in-memory sliding-window rate limiter per client IP and route."""

import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request

from app.config import settings

_BUCKETS: dict[str, deque[float]] = defaultdict(deque)


def reset_rate_limits() -> None:
    _BUCKETS.clear()


def rate_limit_guard(request: Request) -> None:
    limit = settings.rate_limit_per_minute
    if limit <= 0:
        return

    client_ip = request.client.host if request.client else "unknown"
    key = f"{client_ip}:{request.url.path}"
    now = time.monotonic()
    cutoff = now - 60.0

    bucket = _BUCKETS[key]
    while bucket and bucket[0] < cutoff:
        bucket.popleft()

    if len(_BUCKETS) > 1000:
        stale_keys = [k for k, q in _BUCKETS.items() if not q or q[-1] < cutoff]
        for k in stale_keys:
            _BUCKETS.pop(k, None)

    if len(bucket) >= limit:
        raise HTTPException(status_code=429, detail="Rate limit exceeded")

    bucket.append(now)
