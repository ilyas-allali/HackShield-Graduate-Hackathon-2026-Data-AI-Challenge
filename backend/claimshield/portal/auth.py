"""Password-backed browser sessions. Run this module inside the API to provision the first administrator."""

import hashlib
import hmac
import os
import secrets
from datetime import datetime, timedelta, timezone
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import AfterValidator, Field
from pydantic_core import PydanticCustomError
from sqlalchemy import delete, or_, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..db import PortalAccount, PortalAudit, PortalSession, engine, session
from ..models import Model
from . import throttle

Database = Annotated[Session, Depends(session)]
Role = Literal["admin", "investigator", "customer"]
Username = Annotated[str, Field(pattern=r"^[a-z0-9][a-z0-9_-]{1,47}$")]
COMMON = set(
    "password passw0rd letmein welcome qwerty azerty iloveyou admin administrator "
    "monkey dragon football baseball sunshine princess master secret changeme "
    "claimshield axa insurance customer investigator".split()
)
SEQUENCES = ("abcdefghijklmnopqrstuvwxyz", "0123456789", "qwertyuiop", "azertyuiop")


def strong(value: str) -> str:
    """Reject passwords that only pass the length check (review L3)."""
    low = value.lower()
    letters = "".join(c for c in low if c.isalpha())
    runs = any(
        low.replace(" ", "") in (s * 4) or low.replace(" ", "") in (s[::-1] * 4)
        for s in SEQUENCES
    )
    keyboard = len(letters) >= 8 and any(letters in s for s in SEQUENCES)
    if len(set(value)) < 6 or runs or keyboard or letters in COMMON or low in COMMON:
        raise PydanticCustomError("weak_password", "Choose a stronger password")
    return value


Password = Annotated[
    str, Field(min_length=12, max_length=256), AfterValidator(strong)
]
COOKIE = "claimshield_session"


def guard(request: Request):
    if request.method != "GET" and request.headers.get("x-portal-request") != "1":
        raise HTTPException(403, "portal_request_required")


router = APIRouter(
    prefix="/portal-api", dependencies=[Depends(guard)], tags=["portals"]
)


def derive(password, salt):
    # Each hash needs 32 MiB; bound how many run at once (review M2).
    with throttle.hashing_slot():
        return hashlib.scrypt(
            password.encode(), salt=salt, n=2**15, r=8, p=1, maxmem=64 * 1024 * 1024
        ).hex()


def hash_password(password):
    salt = secrets.token_bytes(16)
    return salt.hex() + "." + derive(password, salt)


DUMMY = hash_password(secrets.token_urlsafe(24))


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def public(a):
    return {
        "username": a.username,
        "email": a.email,
        "role": a.role,
        "active": a.active,
        "manager": a.manager,
    }


def audit(db, actor, action, subject):
    db.add(PortalAudit(actor=actor, action=action, subject=subject))


def current(request: Request, db: Database):
    token = request.cookies.get(COOKIE, "")
    account = db.scalar(
        select(PortalAccount)
        .join(PortalSession)
        .where(
            PortalSession.digest == digest(token),
            PortalSession.expires > datetime.now(timezone.utc),
            PortalAccount.active.is_(True),
        )
    )
    if not account:
        raise HTTPException(401, "sign_in_required")
    return account


User = Annotated[PortalAccount, Depends(current)]


def require(user, *roles):
    if user.role not in roles:
        raise HTTPException(403, "permission_denied")


def https(request: Request) -> bool:
    """Mark cookies Secure whenever the browser reached us over HTTPS (review L6).

    PORTAL_HTTPS=1 forces it; otherwise the scheme the proxy forwards decides,
    so plain-HTTP loopback demos keep working without configuration.
    """
    if os.getenv("PORTAL_HTTPS") == "1":
        return True
    proto = request.headers.get("x-forwarded-proto", request.url.scheme)
    return proto.split(",")[0].strip().lower() == "https"


class Login(Model):
    identifier: str = Field(min_length=1, max_length=254)
    password: str = Field(min_length=1, max_length=256)


@router.post("/login")
def login(body: Login, request: Request, response: Response, db: Database):
    ident = body.identifier.strip().lower()
    a = db.scalar(
        select(PortalAccount).where(
            or_(PortalAccount.username == ident, PortalAccount.email == ident)
        )
    )
    now = datetime.now(timezone.utc)
    # Wrong passwords slow down guesses but never lock the owner out: a browser
    # that signed in to this account before is counted apart (review M1).
    key = a.username if a else ident
    known = bool(a) and throttle.device_owner(
        request.cookies.get(throttle.DEVICE_COOKIE)
    ) == a.username
    throttle.check(key, known)
    salt, expected = (a.password_hash if a else DUMMY).split(".")
    valid = hmac.compare_digest(expected, derive(body.password, bytes.fromhex(salt)))
    if not valid or not a or not a.active:
        throttle.failed(key, known)
        raise HTTPException(401, "invalid_credentials")
    throttle.succeeded(key, known)
    a.failed, a.locked_until = 0, None
    token = secrets.token_urlsafe(32)
    db.execute(delete(PortalSession).where(PortalSession.expires <= now))
    db.add(
        PortalSession(
            digest=digest(token), username=a.username, expires=now + timedelta(hours=8)
        )
    )
    db.commit()
    response.set_cookie(
        COOKIE,
        token,
        httponly=True,
        samesite="strict",
        secure=https(request),
        max_age=28800,
    )
    response.set_cookie(
        throttle.DEVICE_COOKIE,
        throttle.device_token(a.username),
        httponly=True,
        samesite="strict",
        secure=https(request),
        max_age=throttle.DEVICE_DAYS * 86400,
        path="/portal-api/login",
    )
    return public(a)


@router.get("/me")
def me(user: User):
    return public(user)


@router.post("/logout")
def logout(request: Request, response: Response, db: Database):
    db.execute(
        delete(PortalSession).where(
            PortalSession.digest == digest(request.cookies.get(COOKIE, ""))
        )
    )
    db.commit()
    response.delete_cookie(COOKIE)
    return {"signed_out": True}


@router.get("/me/profile")
def profile(request: Request, user: User, db: Database):
    """The signed-in account plus when this browser session ends."""
    expires = db.scalar(
        select(PortalSession.expires).where(
            PortalSession.digest == digest(request.cookies.get(COOKIE, ""))
        )
    )
    return {
        **public(user),
        "session_expires": expires.isoformat() if expires else None,
        "password_change": not demo_account(user),
    }


def demo_account(user):
    # The judge demo prefills these passwords on the sign-in page, so changing
    # one would lock every other judge out.
    return bool(os.getenv(f"DEMO_{user.role.upper()}_PASSWORD")) and (
        user.username == f"demo-{user.role}"
    )


class PasswordChange(Model):
    current_password: str = Field(min_length=1, max_length=256)
    new_password: Password


@router.post("/me/password")
def change_password(
    body: PasswordChange, request: Request, user: User, db: Database
):
    if demo_account(user):
        raise HTTPException(403, "demo_account_locked")
    a = db.get(PortalAccount, user.username, with_for_update=True)
    # Same slowdown as sign-in, so this cannot be used to guess passwords.
    key = "password-change:" + a.username
    throttle.check(key, False)
    salt, expected = a.password_hash.split(".")
    if not hmac.compare_digest(
        expected, derive(body.current_password, bytes.fromhex(salt))
    ):
        throttle.failed(key, False)
        raise HTTPException(403, "current_password_incorrect")
    throttle.succeeded(key, False)
    if body.new_password == body.current_password:
        raise HTTPException(422, "password_unchanged")
    a.password_hash = hash_password(body.new_password)
    a.failed, a.locked_until = 0, None
    # Sign out every other browser; this one stays signed in.
    db.execute(
        delete(PortalSession).where(
            PortalSession.username == a.username,
            PortalSession.digest != digest(request.cookies.get(COOKIE, "")),
        )
    )
    audit(db, a.username, "own_password_changed", a.username)
    db.commit()
    return {"changed": True}


class NewAccount(Model):
    username: Username
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=254)
    password: Password
    role: Role


def create(db, body, actor, manager=None):
    a = PortalAccount(
        username=body.username,
        email=body.email.lower(),
        role=body.role,
        manager=manager,
        password_hash=hash_password(body.password),
        active=True,
        failed=0,
    )
    db.add(a)
    audit(db, actor, "account_created", a.username)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "username_or_email_in_use") from None
    return public(a)


if __name__ == "__main__":
    with Session(engine()) as db:
        db.execute(text("SELECT pg_advisory_xact_lock(19371274)"))
        if db.scalar(
            select(PortalAccount.username).where(PortalAccount.role == "admin")
        ):
            raise SystemExit("Administrator already exists")
        password = secrets.token_urlsafe(20)
        create(
            db,
            NewAccount(
                username="admin",
                email="admin@claimshield.local",
                password=password,
                role="admin",
            ),
            "bootstrap",
        )
        print("Username: admin\nPassword: " + password)
