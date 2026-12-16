"""Simple in-memory sliding-window rate limiter for auth/OTP endpoints.

Limits are per client IP + bucket. This is deliberately dependency-free and
is enough for the single-instance Render free tier, but know its limits:
state lives in process memory, so it resets on restart and is NOT shared
across replicas/workers. For multi-instance production use a shared store
(e.g. Redis) or an API gateway limiter.
"""
import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request

_lock = threading.Lock()
_hits: dict[str, deque] = defaultdict(deque)


def _client_ip(request: Request) -> str:
    # Render (and most PaaS) put the real client first in X-Forwarded-For.
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def rate_limit(bucket: str, max_requests: int, window_seconds: int):
    """FastAPI dependency factory: raise 429 once the window is full."""

    def dependency(request: Request) -> None:
        key = f"{bucket}:{_client_ip(request)}"
        now = time.monotonic()
        with _lock:
            window = _hits[key]
            while window and window[0] <= now - window_seconds:
                window.popleft()
            if len(window) >= max_requests:
                retry_after = max(1, int(window[0] + window_seconds - now))
                raise HTTPException(
                    status_code=429,
                    detail=(
                        "Too many attempts. Please wait "
                        f"{retry_after} seconds and try again."
                    ),
                    headers={"Retry-After": str(retry_after)},
                )
            window.append(now)

    return dependency
