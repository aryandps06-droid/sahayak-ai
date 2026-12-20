from __future__ import annotations

import base64
import hashlib
import hmac
import json
import secrets
import time
from collections import defaultdict, deque
from dataclasses import dataclass
from typing import Deque, Dict, Optional

from fastapi import Header, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.config import settings
from app.models.entities import User


@dataclass
class CallerIdentity:
    user: Optional[User]
    guest_session_id: Optional[str]

    @property
    def user_id(self) -> Optional[int]:
        return self.user.id if self.user else None


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt.encode("utf-8"), 150_000
    ).hex()
    return f"{salt}${digest}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt, expected_digest = stored_hash.split("$", 1)
    except ValueError:
        return False
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt.encode("utf-8"), 150_000
    ).hex()
    return hmac.compare_digest(digest, expected_digest)


def create_access_token(user_id: int, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": int(time.time()) + 7 * 24 * 3600,
    }
    raw = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    b64 = base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")
    sig = hmac.new(
        settings.auth_secret.encode("utf-8"), b64.encode("ascii"), hashlib.sha256
    ).hexdigest()
    return f"{b64}.{sig}"


def decode_access_token(token: str) -> Optional[int]:
    try:
        b64, sig = token.split(".", 1)
    except ValueError:
        return None
    expected_sig = hmac.new(
        settings.auth_secret.encode("utf-8"), b64.encode("ascii"), hashlib.sha256
    ).hexdigest()
    if not hmac.compare_digest(sig, expected_sig):
        return None
    padded = b64 + "=" * (-len(b64) % 4)
    try:
        payload = json.loads(base64.urlsafe_b64decode(padded.encode("ascii")))
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        return int(payload["sub"])
    except (ValueError, KeyError, json.JSONDecodeError):
        return None


def resolve_identity(
    db: Session,
    authorization: Optional[str] = Header(default=None),
    x_guest_session: Optional[str] = Header(default=None),
) -> CallerIdentity:
    user: Optional[User] = None
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()
        user_id = decode_access_token(token)
        if user_id is not None:
            user = db.query(User).filter(User.id == user_id).first()

    guest_id: Optional[str] = None
    if not user:
        if x_guest_session:
            cleaned = "".join(
                ch for ch in x_guest_session.strip() if ch.isalnum() or ch in "-_"
            )[:64]
            guest_id = cleaned or "guest-default"
        else:
            guest_id = "guest-default"

    return CallerIdentity(user=user, guest_session_id=guest_id)


class InMemoryRateLimiter:
    """Simple sliding-window rate limiter keyed by client IP and route bucket."""

    def __init__(self, max_requests: int, window_seconds: int) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)

    def check(self, request: Request, bucket: str = "default") -> None:
        client_host = request.client.host if request.client else "unknown"
        key = f"{bucket}:{client_host}"
        now = time.monotonic()
        cutoff = now - self.window_seconds
        queue = self._hits[key]
        while queue and queue[0] < cutoff:
            queue.popleft()
        if len(queue) >= self.max_requests:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many requests. Please wait a moment and try again.",
            )
        queue.append(now)


rate_limiter = InMemoryRateLimiter(
    max_requests=settings.rate_limit_requests,
    window_seconds=settings.rate_limit_window_seconds,
)
