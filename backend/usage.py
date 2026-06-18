"""Per-firm daily LLM usage tracking + caps.

Stores a small counter doc per (firm_id, day, kind) in `llm_usage` collection.
Two kinds tracked:
  - "chat"    : Ava chat messages
  - "extract" : invoice OCR extractions

Caps come from env: LLM_DAILY_CHAT_CAP, LLM_DAILY_EXTRACT_CAP.
"""
import os
from datetime import datetime, timezone
from fastapi import HTTPException, status
from database import db


CHAT_CAP = int(os.environ.get("LLM_DAILY_CHAT_CAP", "200"))
EXTRACT_CAP = int(os.environ.get("LLM_DAILY_EXTRACT_CAP", "50"))


def _today() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def _cap_for(kind: str) -> int:
    return CHAT_CAP if kind == "chat" else EXTRACT_CAP


async def check_and_increment(firm_id: str, kind: str) -> dict:
    """Atomically increment today's usage for firm and raise 429 if cap exceeded."""
    cap = _cap_for(kind)
    day = _today()
    key = {"firm_id": firm_id, "day": day, "kind": kind}

    # First read current count to fail fast (cheaper than an upsert+rollback)
    cur = await db.llm_usage.find_one(key, {"_id": 0, "count": 1})
    used = (cur or {}).get("count", 0)
    if used >= cap:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            f"Daily {kind} limit reached ({cap}). Resets at 00:00 UTC.",
        )

    await db.llm_usage.update_one(
        key,
        {"$inc": {"count": 1}, "$set": {"updated_at": datetime.now(timezone.utc).isoformat()}},
        upsert=True,
    )
    return {"kind": kind, "day": day, "used": used + 1, "cap": cap}


async def usage_summary(firm_id: str) -> dict:
    day = _today()
    rows = {}
    async for r in db.llm_usage.find({"firm_id": firm_id, "day": day}, {"_id": 0}):
        rows[r["kind"]] = r["count"]
    return {
        "day": day,
        "chat": {"used": rows.get("chat", 0), "cap": CHAT_CAP},
        "extract": {"used": rows.get("extract", 0), "cap": EXTRACT_CAP},
    }
