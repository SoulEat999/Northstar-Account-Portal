import hashlib
import logging
import math
import time
from dataclasses import dataclass

from django.core.cache import cache

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class RateLimitResult:
    allowed: bool
    remaining: int
    retry_after: int


def get_client_ip(request) -> str:
    """Resolve client IP, respecting X-Forwarded-For from a trusted reverse proxy."""
    forwarded_for = request.META.get("HTTP_X_FORWARDED_FOR", "")
    if forwarded_for:
        return forwarded_for.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR", "unknown") or "unknown"


def _hash_identifier(value: str) -> str:
    return hashlib.sha256(value.strip().lower().encode("utf-8")).hexdigest()[:24]


def check_rate_limit(scope: str, identifier: str, limit: int, window_seconds: int) -> RateLimitResult:
    """Fixed-window counter backed by Redis (or LocMemCache in isolated unit tests)."""
    now = int(time.time())
    bucket = now // window_seconds
    retry_after = max(1, (bucket + 1) * window_seconds - now)
    hashed = _hash_identifier(identifier)
    key = f"rl:{scope}:{hashed}:{bucket}"

    try:
        added = cache.add(key, 1, timeout=window_seconds + 5)
        if added:
            count = 1
        else:
            count = cache.incr(key)
    except Exception:
        # Fail closed? No, avoid locking out every user on transient cache blip,
        # while logging the operational error clearly.
        logger.exception("Rate limiter cache failure for scope=%s", scope)
        return RateLimitResult(allowed=True, remaining=limit, retry_after=0)

    if count > limit:
        return RateLimitResult(allowed=False, remaining=0, retry_after=retry_after)
    return RateLimitResult(allowed=True, remaining=max(0, limit - count), retry_after=0)


def check_cooldown(scope: str, identifier: str, cooldown_seconds: int) -> RateLimitResult:
    """Enforce a minimum delay between repeated operations (e.g. OTP resends)."""
    now = time.time()
    hashed = _hash_identifier(identifier)
    key = f"cd:{scope}:{hashed}"

    try:
        existing_until = cache.get(key)
        if existing_until is not None and float(existing_until) > now:
            wait = max(1, math.ceil(float(existing_until) - now))
            return RateLimitResult(allowed=False, remaining=0, retry_after=wait)
        cache.set(key, now + cooldown_seconds, timeout=cooldown_seconds + 5)
        return RateLimitResult(allowed=True, remaining=0, retry_after=0)
    except Exception:
        logger.exception("Cooldown cache failure for scope=%s", scope)
        return RateLimitResult(allowed=True, remaining=0, retry_after=0)
