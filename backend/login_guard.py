"""Brute-force protection for /auth/login.

Tracks failed attempts per email in `login_attempts` collection.
After LOGIN_MAX_ATTEMPTS consecutive failures, locks for LOGIN_LOCKOUT_MINUTES minutes.
Successful login resets the counter.
"""
import os
from datetime import datetime, timedelta, timezone
from fastapi import HTTPException, status
from database import db

MAX_ATTEMPTS = int(os.environ.get("LOGIN_MAX_ATTEMPTS", "5"))
LOCKOUT_MINUTES = int(os.environ.get("LOGIN_LOCKOUT_MINUTES", "15"))


def _now() -> datetime:
    return datetime.now(timezone.utc)


async def check_not_locked(email: str) -> None:
    rec = await db.login_attempts.find_one({"email": email}, {"_id": 0})
    if not rec:
        return
    locked_until = rec.get("locked_until")
    if locked_until:
        try:
            lu = datetime.fromisoformat(locked_until)
            if lu > _now():
                mins = int((lu - _now()).total_seconds() / 60) + 1
                raise HTTPException(
                    status.HTTP_429_TOO_MANY_REQUESTS,
                    f"Too many failed login attempts. Try again in {mins} minute(s).",
                )
        except ValueError:
            pass


async def register_failure(email: str) -> int:
    rec = await db.login_attempts.find_one({"email": email}, {"_id": 0}) or {}
    attempts = int(rec.get("attempts", 0)) + 1
    update = {"attempts": attempts, "last_failure": _now().isoformat()}
    if attempts >= MAX_ATTEMPTS:
        update["locked_until"] = (_now() + timedelta(minutes=LOCKOUT_MINUTES)).isoformat()
    await db.login_attempts.update_one(
        {"email": email}, {"$set": update}, upsert=True,
    )
    return attempts


async def register_success(email: str) -> None:
    await db.login_attempts.delete_one({"email": email})
