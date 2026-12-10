"""Sign-in throttling without account lockout (security review M1 and M2).

The old rule locked an account for 10 minutes after 8 wrong passwords, so
anyone could lock out anyone, including the administrator. Instead:

* Wrong passwords slow down further guesses for that account from browsers
  that have never signed in to it: after FREE_FAILURES misses, each new
  attempt must wait an exponentially growing delay (capped), and attempts
  during the wait are refused with 429 before any password hashing.
* A browser that already signed in to the account carries a signed device
  cookie and is not slowed down by other people's failures, so the owner can
  still sign in during an attack (OWASP "device cookies"). Its own misses are
  counted separately and it loses the exemption after DEVICE_FAILURES.
* All sign-ins share a global budget (GLOBAL_LIMIT per GLOBAL_WINDOW) and at
  most HASH_SLOTS scrypt hashes (32 MiB each) run at the same time.

State lives in memory: the API runs as one process. A restart clears it.
The client IP is not used, because behind the Next.js proxy it is either
the proxy's address or a header the client controls.
"""

import base64
import hashlib
import hmac
import os
import secrets
import threading
import time
from collections import deque
from contextlib import contextmanager

from fastapi import HTTPException

FREE_FAILURES = 5
MAX_DELAY = 300.0  # seconds
FORGET_AFTER = 900.0  # a quiet account starts again from zero
DEVICE_FAILURES = 10
DEVICE_COOKIE = "claimshield_device"
DEVICE_DAYS = 90
GLOBAL_LIMIT = 60
GLOBAL_WINDOW = 10.0
MAX_TRACKED = 10000  # bounds memory when many identifiers are guessed
HASH_SLOTS = 4
HASH_WAIT = 10.0

_lock = threading.Lock()
_accounts: dict[str, list[float]] = {}  # key -> [failures, last failure time]
_recent: deque[float] = deque()
_hashing = threading.BoundedSemaphore(HASH_SLOTS)
_secret = (os.getenv("PORTAL_DEVICE_SECRET") or "").encode() or secrets.token_bytes(32)


def reset():
    """Forget all counters (tests)."""
    with _lock:
        _accounts.clear()
        _recent.clear()


def _key(identifier: str) -> str:
    return identifier.strip().lower()


def _delay(failures: float) -> float:
    if failures < FREE_FAILURES:
        return 0.0
    return min(2.0 ** (failures - FREE_FAILURES), MAX_DELAY)


def check(identifier: str, device_ok: bool, now: float | None = None) -> None:
    """Refuse (429) before hashing when this attempt must wait."""
    now = time.monotonic() if now is None else now
    with _lock:
        while _recent and now - _recent[0] > GLOBAL_WINDOW:
            _recent.popleft()
        if len(_recent) >= GLOBAL_LIMIT:
            raise HTTPException(429, "try_again_later", headers={"Retry-After": "10"})
        _recent.append(now)
        key = ("device:" if device_ok else "") + _key(identifier)
        state = _accounts.get(key)
        if not state:
            return
        failures, last = state
        if now - last > FORGET_AFTER:
            del _accounts[key]
            return
        wait = last + _delay(failures) - now
        if wait > 0:
            raise HTTPException(
                429, "try_again_later", headers={"Retry-After": str(int(wait) + 1)}
            )


def failed(identifier: str, device_ok: bool, now: float | None = None) -> None:
    now = time.monotonic() if now is None else now
    key = ("device:" if device_ok else "") + _key(identifier)
    with _lock:
        if key not in _accounts and len(_accounts) >= MAX_TRACKED:
            for old in [k for k, (_, t) in _accounts.items() if now - t > FORGET_AFTER]:
                del _accounts[old]
            if len(_accounts) >= MAX_TRACKED:
                # Keep counting the busiest keys; drop the oldest one.
                del _accounts[min(_accounts, key=lambda k: _accounts[k][1])]
        failures, _ = _accounts.get(key, (0, now))
        _accounts[key] = [failures + 1, now]


def succeeded(identifier: str, device_ok: bool) -> None:
    with _lock:
        _accounts.pop(("device:" if device_ok else "") + _key(identifier), None)


@contextmanager
def hashing_slot():
    """Bound concurrent scrypt work; a flood waits briefly, then gets 503."""
    if not _hashing.acquire(timeout=HASH_WAIT):
        raise HTTPException(503, "busy_try_again", headers={"Retry-After": "5"})
    try:
        yield
    finally:
        _hashing.release()


def _sign(payload: bytes) -> str:
    return base64.urlsafe_b64encode(hmac.new(_secret, payload, hashlib.sha256).digest()).decode().rstrip("=")


def device_token(username: str, now: float | None = None) -> str:
    expires = int((time.time() if now is None else now) + DEVICE_DAYS * 86400)
    payload = f"{username}:{expires}".encode()
    return base64.urlsafe_b64encode(payload).decode().rstrip("=") + "." + _sign(payload)


def device_owner(token: str | None, now: float | None = None) -> str | None:
    """The username a valid, unexpired device cookie was issued for."""
    if not token or "." not in token:
        return None
    body, signature = token.rsplit(".", 1)
    try:
        payload = base64.urlsafe_b64decode(body + "=" * (-len(body) % 4))
        username, expires = payload.decode().rsplit(":", 1)
        expired = int(expires) < (time.time() if now is None else now)
    except (ValueError, UnicodeDecodeError):
        return None
    if expired or not hmac.compare_digest(signature, _sign(payload)):
        return None
    return username
