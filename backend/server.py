"""Ava Finance OS — FastAPI backend (single-file routes)."""
from __future__ import annotations

import os
import re
import logging
from pathlib import Path
from typing import List, Optional, Any, Dict

from dotenv import load_dotenv
from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File, Form, Header, status
from fastapi.responses import StreamingResponse
from starlette.middleware.cors import CORSMiddleware
from pydantic import BaseModel

ROOT = Path(__file__).parent
load_dotenv(ROOT / ".env")

from database import db, ensure_indexes  # noqa: E402
from auth import (  # noqa: E402
    hash_password, verify_password, create_token, get_current_user,
)
from models import (  # noqa: E402
    Firm, Company, User, UserPublic, Vendor, Customer, Invoice, Bill,
    BankAccount, BankTransaction, Approval, AvaTask, WorkfeedItem, AuditLog,
    AvaConversation, AvaMessage, RegisterFirmRequest, LoginRequest,
    TokenResponse, CompanyCreate, UserCreate, ChatRequest, ApprovalDecision,
    InvoiceCreate, AutonomySettings, AnomalyFlag, LineItem, now_iso, new_id,
    VerifyEmailRequest, ForgotPasswordRequest, ResetPasswordRequest,
    ResendVerificationRequest,
)
from ava_service import stream_ava, generate_text, MODEL_REGISTRY  # noqa: E402
from usage import check_and_increment, usage_summary  # noqa: E402
from login_guard import check_not_locked, register_failure, register_success  # noqa: E402
from email_service import send_verification_email, send_password_reset_email  # noqa: E402
import storage  # noqa: E402
import hashlib  # noqa: E402
import secrets  # noqa: E402
from datetime import datetime, timedelta, timezone  # noqa: E402

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("ava")

app = FastAPI(title="Ava Finance OS")
api = APIRouter(prefix="/api")


# --------------- helpers ---------------

def public_user(u: dict) -> UserPublic:
    return UserPublic(
        id=u["id"], firm_id=u["firm_id"], email=u["email"], name=u["name"],
        role=u["role"], avatar_url=u.get("avatar_url"),
        company_ids=u.get("company_ids", []),
        email_verified=bool(u.get("email_verified", False)),
    )


def _hash_token(t: str) -> str:
    return hashlib.sha256(t.encode("utf-8")).hexdigest()


def _utc_iso(delta_minutes: int = 0) -> str:
    return (datetime.now(timezone.utc) + timedelta(minutes=delta_minutes)).isoformat()


async def _issue_email_token(email: str, kind: str, ttl_minutes: int) -> str:
    """Generate, hash and persist a one-time email token. Returns the raw token."""
    raw = secrets.token_urlsafe(32)
    # Invalidate any prior unused tokens of the same kind for the email.
    await db.email_tokens.update_many(
        {"email": email, "kind": kind, "used": False},
        {"$set": {"used": True, "invalidated": True}},
    )
    await db.email_tokens.insert_one({
        "email": email,
        "kind": kind,
        "token_hash": _hash_token(raw),
        "used": False,
        "created_at": _utc_iso(),
        "expires_at": _utc_iso(ttl_minutes),
    })
    return raw


async def _consume_email_token(email: str, raw_token: str, kind: str) -> bool:
    rec = await db.email_tokens.find_one({
        "email": email,
        "kind": kind,
        "token_hash": _hash_token(raw_token),
        "used": False,
    })
    if not rec:
        return False
    try:
        exp = datetime.fromisoformat(rec["expires_at"])
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if exp < datetime.now(timezone.utc):
            return False
    except Exception:
        return False
    await db.email_tokens.update_one({"_id": rec["_id"]}, {"$set": {"used": True, "consumed_at": _utc_iso()}})
    return True


REQUIRE_VERIFY = os.environ.get("REQUIRE_EMAIL_VERIFICATION", "true").lower() == "true"


def clean(doc: dict) -> dict:
    if not doc:
        return doc
    doc.pop("_id", None)
    return doc


async def list_clean(cursor, limit: int = 500) -> List[dict]:
    out = await cursor.to_list(limit)
    return [clean(d) for d in out]


def slugify(s: str) -> str:
    return re.sub(r"[^a-z0-9-]+", "-", s.lower()).strip("-")[:48] or "firm"


async def log_audit(firm_id: str, actor: str, actor_name: str, action: str,
                    entity_type: str, summary: str,
                    entity_id: Optional[str] = None, company_id: Optional[str] = None,
                    details: Optional[dict] = None) -> None:
    a = AuditLog(
        firm_id=firm_id, company_id=company_id, actor=actor, actor_name=actor_name,
        action=action, entity_type=entity_type, entity_id=entity_id,
        summary=summary, details=details,
    ).model_dump()
    await db.audit_logs.insert_one(a)


async def assert_company(user: dict, company_id: str) -> dict:
    co = await db.companies.find_one({"id": company_id, "firm_id": user["firm_id"]}, {"_id": 0})
    if not co:
        raise HTTPException(404, "Company not found")
    return co


# --------------- health ---------------

@api.get("/")
async def root():
    return {"service": "Ava Finance OS", "status": "ok"}


# --------------- auth ---------------

@api.post("/auth/register-firm")
async def register_firm(body: RegisterFirmRequest):
    if await db.users.find_one({"email": body.admin_email}):
        raise HTTPException(409, "Email already registered")
    slug_base = slugify(body.firm_name)
    slug = slug_base
    i = 1
    while await db.firms.find_one({"slug": slug}):
        i += 1
        slug = f"{slug_base}-{i}"

    firm = Firm(name=body.firm_name, slug=slug).model_dump()
    await db.firms.insert_one(firm)

    company = Company(
        firm_id=firm["id"], name=body.company_name or body.firm_name, currency="ZAR",
    ).model_dump()
    await db.companies.insert_one(company)

    user = User(
        firm_id=firm["id"], email=body.admin_email, name=body.admin_name,
        password_hash=hash_password(body.password), role="admin",
        email_verified=False,
    ).model_dump()
    await db.users.insert_one(user)

    await log_audit(firm["id"], user["id"], user["name"], "firm.register",
                    "firm", f"Registered firm {firm['name']}", firm["id"])

    # Send verification email
    raw_token = await _issue_email_token(body.admin_email, "verify", ttl_minutes=24 * 60)
    sent = await send_verification_email(body.admin_email, body.admin_name, raw_token)

    return {
        "message": "Registration successful. Please check your email to verify your account before signing in.",
        "email": body.admin_email,
        "email_sent": sent,
    }


@api.post("/auth/verify-email", response_model=TokenResponse)
async def verify_email(body: VerifyEmailRequest):
    ok = await _consume_email_token(body.email, body.token, "verify")
    if not ok:
        raise HTTPException(400, "Invalid or expired verification link.")
    user = await db.users.find_one({"email": body.email}, {"_id": 0})
    if not user:
        raise HTTPException(404, "User not found")
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"email_verified": True, "verified_at": now_iso(), "updated_at": now_iso()}},
    )
    user["email_verified"] = True
    firm = clean(await db.firms.find_one({"id": user["firm_id"]}))
    companies = await list_clean(db.companies.find({"firm_id": user["firm_id"]}))
    token = create_token(user["id"], user["firm_id"])
    return TokenResponse(
        access_token=token, user=public_user(user),
        firm=Firm(**firm), companies=[Company(**c) for c in companies],
    )


@api.post("/auth/resend-verification")
async def resend_verification(body: ResendVerificationRequest):
    user = await db.users.find_one({"email": body.email}, {"_id": 0})
    if user and not user.get("email_verified"):
        raw = await _issue_email_token(body.email, "verify", ttl_minutes=24 * 60)
        await send_verification_email(body.email, user["name"], raw)
    return {"message": "If an unverified account exists for that email, a new verification link has been sent."}


@api.post("/auth/forgot-password")
async def forgot_password(body: ForgotPasswordRequest):
    user = await db.users.find_one({"email": body.email}, {"_id": 0})
    if user:
        raw = await _issue_email_token(body.email, "reset", ttl_minutes=60)
        await send_password_reset_email(body.email, user.get("name", ""), raw)
    return {"message": "If an account exists for that email, a password reset link has been sent."}


@api.post("/auth/reset-password")
async def reset_password(body: ResetPasswordRequest):
    if len(body.new_password) < 8:
        raise HTTPException(400, "Password must be at least 8 characters.")
    ok = await _consume_email_token(body.email, body.token, "reset")
    if not ok:
        raise HTTPException(400, "Invalid or expired reset link.")
    user = await db.users.find_one({"email": body.email}, {"_id": 0})
    if not user:
        raise HTTPException(404, "User not found")
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"password_hash": hash_password(body.new_password), "updated_at": now_iso()}},
    )
    await register_success(body.email)
    await log_audit(user["firm_id"], user["id"], user.get("name", ""), "auth.password_reset",
                    "user", "Password reset via email link", user["id"])
    return {"message": "Password updated. You can now sign in."}


@api.post("/auth/login", response_model=TokenResponse)
async def login(body: LoginRequest):
    await check_not_locked(body.email)
    user = await db.users.find_one({"email": body.email}, {"_id": 0})
    if not user or not verify_password(body.password, user["password_hash"]):
        attempts = await register_failure(body.email)
        from login_guard import MAX_ATTEMPTS, LOCKOUT_MINUTES
        if attempts >= MAX_ATTEMPTS:
            raise HTTPException(
                429,
                f"Too many failed attempts. Account temporarily locked for {LOCKOUT_MINUTES} minutes.",
            )
        raise HTTPException(401, "Invalid credentials")
    if not user.get("active", True):
        raise HTTPException(403, "Account disabled")
    if REQUIRE_VERIFY and not user.get("email_verified", False):
        raise HTTPException(
            403,
            "Please verify your email before signing in. Check your inbox for the verification link.",
        )
    await register_success(body.email)
    firm = clean(await db.firms.find_one({"id": user["firm_id"]}))
    companies = await list_clean(db.companies.find({"firm_id": user["firm_id"]}))
    token = create_token(user["id"], user["firm_id"])
    return TokenResponse(
        access_token=token, user=public_user(user),
        firm=Firm(**firm), companies=[Company(**c) for c in companies],
    )


@api.get("/auth/me", response_model=TokenResponse)
async def me(user: dict = Depends(get_current_user)):
    firm = clean(await db.firms.find_one({"id": user["firm_id"]}))
    companies = await list_clean(db.companies.find({"firm_id": user["firm_id"]}))
    token = create_token(user["id"], user["firm_id"])
    return TokenResponse(
        access_token=token, user=public_user(user),
        firm=Firm(**firm), companies=[Company(**c) for c in companies],
    )


# --------------- firm / companies / users ---------------

@api.get("/companies", response_model=List[Company])
async def list_companies(user: dict = Depends(get_current_user)):
    rows = await list_clean(db.companies.find({"firm_id": user["firm_id"]}))
    return [Company(**r) for r in rows]


@api.post("/companies", response_model=Company)
async def create_company(body: CompanyCreate, user: dict = Depends(get_current_user)):
    if user["role"] not in ("admin", "cfo"):
        raise HTTPException(403, "Only admin or CFO can add a company")
    c = Company(firm_id=user["firm_id"], **body.model_dump()).model_dump()
    await db.companies.insert_one(c)
    await log_audit(user["firm_id"], user["id"], user["name"], "company.create",
                    "company", f"Added company {c['name']}", c["id"], c["id"])
    return Company(**clean(c))


@api.get("/users", response_model=List[UserPublic])
async def list_users(user: dict = Depends(get_current_user)):
    rows = await list_clean(db.users.find({"firm_id": user["firm_id"]}))
    return [public_user(r) for r in rows]


@api.post("/users", response_model=UserPublic)
async def create_user(body: UserCreate, user: dict = Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(403, "Only admin can add users")
    if await db.users.find_one({"email": body.email}):
        raise HTTPException(409, "Email already used")
    u = User(
        firm_id=user["firm_id"], email=body.email, name=body.name,
        password_hash=hash_password(body.password), role=body.role,
        company_ids=body.company_ids,
    ).model_dump()
    await db.users.insert_one(u)
    return public_user(u)


# --------------- dashboard ---------------

@api.get("/dashboard/{company_id}")
async def dashboard(company_id: str, user: dict = Depends(get_current_user)):
    co = await assert_company(user, company_id)
    firm_id = user["firm_id"]
    filt = {"firm_id": firm_id, "company_id": company_id}

    # invoices processed today (created today)
    inv_total = await db.invoices.count_documents({**filt, "direction": "payable"})
    inv_auto = await db.invoices.count_documents({**filt, "direction": "payable", "status": "auto_approved"})
    inv_review = await db.invoices.count_documents({**filt, "status": "needs_review"})
    inv_blocked = await db.invoices.count_documents({**filt, "status": {"$in": ["blocked", "on_hold"]}})

    bills_cur = db.bills.find({**filt, "status": "scheduled"})
    bills = await list_clean(bills_cur)
    bills_total = sum(b["amount"] for b in bills)

    bank_accts = await list_clean(db.bank_accounts.find(filt))
    cash_position = sum(b["balance"] for b in bank_accts)

    overdue_invs = await list_clean(db.invoices.find({
        **filt, "direction": "receivable",
        "due_date": {"$lt": now_iso()},
    }))
    overdue_total = sum(i["total"] for i in overdue_invs)

    approvals = await list_clean(db.approvals.find({**filt, "status": "pending"}).sort("created_at", -1).limit(8))
    tasks = await list_clean(db.ava_tasks.find(filt).sort("created_at", -1).limit(6))

    # Top overdue clients
    cust_map: Dict[str, Dict[str, Any]] = {}
    for inv in overdue_invs:
        key = inv.get("customer_name") or "Unknown"
        d = cust_map.setdefault(key, {"name": key, "amount": 0, "days": 0})
        d["amount"] += inv["total"]
        # crude days overdue
        try:
            from datetime import datetime
            due = datetime.fromisoformat(inv["due_date"])
            now = datetime.now(due.tzinfo) if due.tzinfo else datetime.utcnow()
            d["days"] = max(d["days"], (now - due).days)
        except Exception:
            pass
    top_overdue = sorted(cust_map.values(), key=lambda x: -x["amount"])[:5]

    # cash flow series (24 points)
    import math
    series = []
    for i in range(24):
        series.append({
            "label": f"d{i}",
            "incoming": round(800000 + math.sin(i / 3) * 250000 + (i * 8000), 0),
            "outgoing": round(500000 + math.cos(i / 4) * 180000 + (i * 4000), 0),
        })

    return {
        "company": co,
        "kpis": {
            "invoices_processed_today": inv_total,
            "invoices_auto_approved": inv_auto,
            "invoices_needs_review": inv_review,
            "invoices_blocked": inv_blocked,
            "bills_count": len(bills),
            "bills_total": bills_total,
            "cash_position": cash_position,
            "overdue_total": overdue_total,
            "overdue_count": len(overdue_invs),
        },
        "morning_brief": {
            "items": [
                {"icon": "check", "title": f"{inv_total} invoices processed", "detail": f"{inv_auto} were auto-approved and posted."},
                {"icon": "alert", "title": f"{inv_review} invoices need review", "detail": "Missing PO or unusual amounts."},
                {"icon": "warn", "title": f"{inv_blocked} potential duplicates / blocked", "detail": "I've put them on hold."},
                {"icon": "info", "title": f"{len(bills)} bills due this week", "detail": f"Total amount R{int(bills_total):,}."},
                {"icon": "info", "title": "Cash flow update", "detail": "Cash low in 14 days if no changes."},
            ]
        },
        "approvals": approvals,
        "tasks": tasks,
        "top_overdue_clients": top_overdue,
        "cash_flow": series,
    }


# --------------- invoices ---------------

@api.get("/invoices/{company_id}")
async def list_invoices(company_id: str, status_filter: Optional[str] = None,
                        direction: Optional[str] = None, q: Optional[str] = None,
                        user: dict = Depends(get_current_user)):
    await assert_company(user, company_id)
    f = {"firm_id": user["firm_id"], "company_id": company_id}
    if status_filter:
        f["status"] = status_filter
    if direction:
        f["direction"] = direction
    if q:
        f["$or"] = [
            {"invoice_number": {"$regex": q, "$options": "i"}},
            {"vendor_name": {"$regex": q, "$options": "i"}},
            {"customer_name": {"$regex": q, "$options": "i"}},
        ]
    rows = await list_clean(db.invoices.find(f).sort("created_at", -1).limit(200))
    return rows


@api.get("/invoice/{invoice_id}")
async def get_invoice(invoice_id: str, user: dict = Depends(get_current_user)):
    inv = await db.invoices.find_one({"id": invoice_id, "firm_id": user["firm_id"]}, {"_id": 0})
    if not inv:
        raise HTTPException(404, "Not found")
    return inv


@api.post("/invoices")
async def create_invoice(body: InvoiceCreate, user: dict = Depends(get_current_user)):
    await assert_company(user, body.company_id)
    inv = Invoice(firm_id=user["firm_id"], **body.model_dump(),
                  status="needs_review", confidence=0.9).model_dump()
    await db.invoices.insert_one(inv)
    await log_audit(user["firm_id"], user["id"], user["name"], "invoice.create",
                    "invoice", f"Created invoice {inv['invoice_number']}",
                    inv["id"], body.company_id)
    return clean(inv)


@api.post("/invoices/extract")
async def extract_invoice(company_id: str = Form(...), file: UploadFile = File(...),
                          user: dict = Depends(get_current_user)):
    """Upload a PDF/image and extract structured invoice data with Claude vision."""
    await assert_company(user, company_id)
    await check_and_increment(user["firm_id"], "extract")

    content = await file.read()
    mime = file.content_type or ("application/pdf" if file.filename.lower().endswith(".pdf") else "image/png")
    # Persist to GridFS so the file survives container restarts/redeploys
    gridfs_id = await storage.save_bytes(file.filename, content, mime, user["firm_id"], company_id)
    # Materialise a temp copy for the LLM client (it needs a filesystem path)
    suffix = Path(file.filename).suffix or (".pdf" if "pdf" in mime else ".png")
    tmp_path = await storage.to_temp_path(gridfs_id, suffix=suffix)

    # Try Gemini vision via emergentintegrations (supports PDF/image attachments)
    from emergentintegrations.llm.chat import LlmChat, UserMessage, FileContentWithMimeType, TextDelta, StreamDone

    prompt = (
        "Extract this invoice into strict JSON with keys: "
        "vendor_name, invoice_number, po_number, invoice_date (ISO), due_date (ISO), "
        "currency (3-letter), subtotal (number), vat (number), total (number), "
        "line_items (array of {description, quantity, unit_price, amount}). "
        "If a field is missing, use null. Return ONLY the JSON object, no prose."
    )
    chat = LlmChat(
        api_key=os.environ.get("EMERGENT_LLM_KEY", ""),
        session_id=f"extract-{new_id()}",
        system_message="You are an expert invoice OCR engine. Output strict JSON only.",
    ).with_model("gemini", "gemini-3.1-pro-preview")

    parts: list[str] = []
    try:
        async for ev in chat.stream_message(UserMessage(
            text=prompt,
            file_contents=[FileContentWithMimeType(file_path=tmp_path, mime_type=mime)],
        )):
            if isinstance(ev, TextDelta):
                parts.append(ev.content)
            elif isinstance(ev, StreamDone):
                break
    except Exception as e:
        log.exception("extract failed")
        storage.cleanup(tmp_path)
        raise HTTPException(500, f"Extraction failed: {type(e).__name__}: {e}")
    finally:
        storage.cleanup(tmp_path)

    raw = "".join(parts).strip()
    # try to find a JSON object
    m = re.search(r"\{[\s\S]*\}", raw)
    import json as _json
    data: Dict[str, Any] = {}
    if m:
        try:
            data = _json.loads(m.group(0))
        except Exception:
            data = {"raw": raw}
    line_items = []
    for li in (data.get("line_items") or []):
        if isinstance(li, dict):
            line_items.append(LineItem(
                description=str(li.get("description") or ""),
                quantity=float(li.get("quantity") or 1),
                unit_price=float(li.get("unit_price") or 0),
                amount=float(li.get("amount") or 0),
            ).model_dump())

    # Compute confidence based on field completeness
    keys = ["vendor_name", "invoice_number", "invoice_date", "total"]
    filled = sum(1 for k in keys if data.get(k))
    confidence = round(0.6 + 0.1 * filled, 2)

    inv = Invoice(
        firm_id=user["firm_id"], company_id=company_id, direction="payable",
        vendor_name=data.get("vendor_name") or "Unknown vendor",
        invoice_number=str(data.get("invoice_number") or f"INV-{new_id()[:6].upper()}"),
        po_number=data.get("po_number"),
        invoice_date=data.get("invoice_date") or now_iso(),
        due_date=data.get("due_date"),
        currency=data.get("currency") or "ZAR",
        subtotal=float(data.get("subtotal") or 0),
        vat=float(data.get("vat") or 0),
        total=float(data.get("total") or 0),
        line_items=line_items,
        status="needs_review", confidence=confidence,
        ava_reasoning="Extracted from uploaded document. Please verify totals and PO match before approval.",
        source_file=gridfs_id, extracted_raw=data,
    ).model_dump()

    # Anomaly: duplicate check
    dup = await db.invoices.find_one({
        "firm_id": user["firm_id"], "company_id": company_id,
        "invoice_number": inv["invoice_number"],
    })
    if dup:
        inv["anomalies"].append(AnomalyFlag(code="duplicate_suspected", severity="high",
            message=f"An invoice with number {inv['invoice_number']} already exists.").model_dump())
        inv["status"] = "on_hold"

    await db.invoices.insert_one(inv)
    await log_audit(user["firm_id"], "ava", "Ava", "invoice.extract", "invoice",
                    f"Extracted invoice {inv['invoice_number']} from {file.filename}",
                    inv["id"], company_id, details={"file_id": gridfs_id, "confidence": confidence})

    return clean(inv)


@api.post("/invoice/{invoice_id}/approve")
async def approve_invoice(invoice_id: str, user: dict = Depends(get_current_user)):
    inv = await db.invoices.find_one({"id": invoice_id, "firm_id": user["firm_id"]})
    if not inv:
        raise HTTPException(404, "Not found")
    await db.invoices.update_one({"id": invoice_id},
        {"$set": {"status": "approved", "updated_at": now_iso()}})
    await log_audit(user["firm_id"], user["id"], user["name"], "invoice.approve",
                    "invoice", f"Approved {inv['invoice_number']}",
                    invoice_id, inv.get("company_id"))
    return {"ok": True}


# --------------- bills ---------------

@api.get("/bills/{company_id}")
async def list_bills(company_id: str, user: dict = Depends(get_current_user)):
    await assert_company(user, company_id)
    return await list_clean(db.bills.find({
        "firm_id": user["firm_id"], "company_id": company_id,
    }).sort("due_date", 1))


# --------------- banking ---------------

@api.get("/bank/accounts/{company_id}")
async def bank_accounts(company_id: str, user: dict = Depends(get_current_user)):
    await assert_company(user, company_id)
    return await list_clean(db.bank_accounts.find({
        "firm_id": user["firm_id"], "company_id": company_id,
    }))


@api.get("/bank/transactions/{company_id}")
async def bank_transactions(company_id: str, user: dict = Depends(get_current_user)):
    await assert_company(user, company_id)
    return await list_clean(db.bank_transactions.find({
        "firm_id": user["firm_id"], "company_id": company_id,
    }).sort("date", -1).limit(200))


@api.post("/bank/reconcile/{txn_id}")
async def reconcile(txn_id: str, user: dict = Depends(get_current_user)):
    t = await db.bank_transactions.find_one({"id": txn_id, "firm_id": user["firm_id"]})
    if not t:
        raise HTTPException(404, "Not found")
    await db.bank_transactions.update_one({"id": txn_id}, {"$set": {"reconciled": True}})
    await log_audit(user["firm_id"], user["id"], user["name"], "bank.reconcile",
                    "bank_transaction", f"Reconciled {t['description']}",
                    txn_id, t.get("company_id"))
    return {"ok": True}


# --------------- vendors / customers ---------------

@api.get("/vendors/{company_id}")
async def list_vendors(company_id: str, user: dict = Depends(get_current_user)):
    await assert_company(user, company_id)
    return await list_clean(db.vendors.find({
        "firm_id": user["firm_id"], "company_id": company_id,
    }))


@api.get("/customers/{company_id}")
async def list_customers(company_id: str, user: dict = Depends(get_current_user)):
    await assert_company(user, company_id)
    return await list_clean(db.customers.find({
        "firm_id": user["firm_id"], "company_id": company_id,
    }))


# --------------- approvals ---------------

@api.get("/approvals/{company_id}")
async def list_approvals(company_id: str, status_filter: Optional[str] = "pending",
                         user: dict = Depends(get_current_user)):
    await assert_company(user, company_id)
    f = {"firm_id": user["firm_id"], "company_id": company_id}
    if status_filter and status_filter != "all":
        f["status"] = status_filter
    return await list_clean(db.approvals.find(f).sort("created_at", -1).limit(200))


@api.post("/approval/{approval_id}/decide")
async def decide_approval(approval_id: str, body: ApprovalDecision,
                          user: dict = Depends(get_current_user)):
    a = await db.approvals.find_one({"id": approval_id, "firm_id": user["firm_id"]})
    if not a:
        raise HTTPException(404, "Not found")
    await db.approvals.update_one({"id": approval_id}, {"$set": {
        "status": body.decision, "decided_by": user["id"], "decided_at": now_iso(),
        "decision_note": body.note, "updated_at": now_iso(),
    }})
    # if attached to invoice, mirror status
    if a.get("subject_type") == "invoice" and a.get("subject_id"):
        new_inv_status = "approved" if body.decision == "approved" else (
            "rejected" if body.decision == "rejected" else "needs_review")
        await db.invoices.update_one({"id": a["subject_id"]}, {"$set": {"status": new_inv_status}})
    await log_audit(user["firm_id"], user["id"], user["name"], f"approval.{body.decision}",
                    "approval", f"{body.decision.title()} – {a['title']}",
                    approval_id, a.get("company_id"), details={"note": body.note})

    # Drop a workfeed item for the action
    await db.workfeed.insert_one(WorkfeedItem(
        firm_id=user["firm_id"], company_id=a["company_id"], actor="user",
        user_id=user["id"], title=f"{user['name']} {body.decision} – {a['title']}",
        body=body.note or "", category="approval",
        confidence=1.0, risk=a.get("risk", "low"),
    ).model_dump())
    return {"ok": True}


# --------------- tasks + workfeed ---------------

@api.get("/tasks/{company_id}")
async def list_tasks(company_id: str, user: dict = Depends(get_current_user)):
    await assert_company(user, company_id)
    return await list_clean(db.ava_tasks.find({
        "firm_id": user["firm_id"], "company_id": company_id,
    }).sort("created_at", -1).limit(50))


@api.get("/workfeed/{company_id}")
async def workfeed(company_id: str, user: dict = Depends(get_current_user)):
    await assert_company(user, company_id)
    return await list_clean(db.workfeed.find({
        "firm_id": user["firm_id"], "company_id": company_id,
    }).sort("created_at", -1).limit(100))


# --------------- audit ---------------

@api.get("/audit/{company_id}")
async def audit(company_id: str, user: dict = Depends(get_current_user)):
    await assert_company(user, company_id)
    return await list_clean(db.audit_logs.find({
        "firm_id": user["firm_id"],
        "$or": [{"company_id": company_id}, {"company_id": None}],
    }).sort("created_at", -1).limit(200))


# --------------- settings ---------------

@api.put("/company/{company_id}/autonomy")
async def set_autonomy(company_id: str, body: AutonomySettings, user: dict = Depends(get_current_user)):
    if user["role"] not in ("admin", "cfo", "finance_manager"):
        raise HTTPException(403, "Insufficient role")
    if not (1 <= body.autonomy_level <= 5):
        raise HTTPException(400, "Level must be 1-5")
    co = await assert_company(user, company_id)
    await db.companies.update_one({"id": company_id},
        {"$set": {"autonomy_level": body.autonomy_level, "updated_at": now_iso()}})
    await log_audit(user["firm_id"], user["id"], user["name"], "autonomy.change",
                    "company", f"Set autonomy level to {body.autonomy_level} for {co['name']}",
                    company_id, company_id)
    return {"ok": True, "autonomy_level": body.autonomy_level}


# --------------- Ava chat ---------------

@api.get("/ava/conversations/{company_id}")
async def list_convs(company_id: str, user: dict = Depends(get_current_user)):
    await assert_company(user, company_id)
    return await list_clean(db.ava_conversations.find({
        "firm_id": user["firm_id"], "company_id": company_id, "user_id": user["id"],
    }).sort("last_message_at", -1).limit(40))


@api.get("/ava/messages/{conversation_id}")
async def list_msgs(conversation_id: str, user: dict = Depends(get_current_user)):
    conv = await db.ava_conversations.find_one({"id": conversation_id, "firm_id": user["firm_id"]})
    if not conv:
        raise HTTPException(404, "Not found")
    return await list_clean(db.ava_messages.find({"conversation_id": conversation_id}).sort("created_at", 1))


async def build_ava_context(firm_id: str, company_id: str, user: dict) -> Dict[str, Any]:
    company = await db.companies.find_one({"id": company_id}, {"_id": 0})
    firm = await db.firms.find_one({"id": firm_id}, {"_id": 0})
    approvals = await list_clean(db.approvals.find({
        "firm_id": firm_id, "company_id": company_id, "status": "pending"
    }).sort("created_at", -1).limit(8))
    recent_invs = await list_clean(db.invoices.find({
        "firm_id": firm_id, "company_id": company_id, "status": {"$in": ["needs_review", "on_hold", "blocked"]}
    }).sort("created_at", -1).limit(8))
    tasks = await list_clean(db.ava_tasks.find({
        "firm_id": firm_id, "company_id": company_id,
    }).sort("created_at", -1).limit(8))

    def trim_inv(i):
        return {
            "n": i.get("invoice_number"), "vendor": i.get("vendor_name"),
            "total": i.get("total"), "status": i.get("status"),
            "flags": [a["code"] for a in i.get("anomalies", [])],
        }

    def trim_app(a):
        return {
            "title": a.get("title"), "risk": a.get("risk"),
            "amount": a.get("amount"), "confidence": a.get("confidence"),
        }

    def trim_task(t):
        return {"title": t["title"], "status": t["status"], "progress": t["progress"]}

    return {
        "firm": (firm or {}).get("name"),
        "company": (company or {}).get("name"),
        "user": f"{user['name']} ({user['role']})",
        "pending_approvals": [trim_app(a) for a in approvals],
        "recent_invoices": [trim_inv(i) for i in recent_invs],
        "recent_tasks": [trim_task(t) for t in tasks],
    }


@api.post("/ava/chat")
async def ava_chat(body: ChatRequest, user: dict = Depends(get_current_user)):
    await assert_company(user, body.company_id)
    await check_and_increment(user["firm_id"], "chat")
    conv_id = body.conversation_id
    if not conv_id:
        conv = AvaConversation(
            firm_id=user["firm_id"], company_id=body.company_id,
            user_id=user["id"],
            title=body.message[:60] if body.message else "New conversation",
        ).model_dump()
        await db.ava_conversations.insert_one(conv)
        conv_id = conv["id"]
    else:
        if not await db.ava_conversations.find_one({"id": conv_id, "firm_id": user["firm_id"]}):
            raise HTTPException(404, "Conversation not found")

    user_msg = AvaMessage(
        conversation_id=conv_id, firm_id=user["firm_id"], company_id=body.company_id,
        role="user", user_id=user["id"], content=body.message,
    ).model_dump()
    await db.ava_messages.insert_one(user_msg)

    ctx = await build_ava_context(user["firm_id"], body.company_id, user)
    history = await list_clean(db.ava_messages.find({"conversation_id": conv_id}).sort("created_at", 1))
    history_min = [{"role": m["role"], "content": m["content"]} for m in history[:-1]]

    model_key = body.model or "claude"

    async def event_gen():
        # Send conversation id first so frontend knows
        yield f"event: conv\ndata: {conv_id}\n\n"
        full = []
        async for chunk in stream_ava(
            session_id=conv_id, message=body.message,
            model_key=model_key, context=ctx, history=history_min,
        ):
            full.append(chunk)
            # SSE-encoded delta
            safe = chunk.replace("\n", "\\n")
            yield f"event: delta\ndata: {safe}\n\n"
        text = "".join(full)
        assistant_msg = AvaMessage(
            conversation_id=conv_id, firm_id=user["firm_id"], company_id=body.company_id,
            role="assistant", content=text, model=model_key,
        ).model_dump()
        await db.ava_messages.insert_one(assistant_msg)
        await db.ava_conversations.update_one({"id": conv_id},
            {"$set": {"last_message_at": now_iso()}})
        yield "event: done\ndata: {}\n\n"

    return StreamingResponse(
        event_gen(), media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@api.get("/ava/models")
async def list_models():
    return [{"key": k, "provider": v[0], "model": v[1]} for k, v in MODEL_REGISTRY.items()]


@api.post("/ava/briefing/{company_id}")
async def briefing(company_id: str, user: dict = Depends(get_current_user)):
    """Generate a proactive morning briefing using the LLM."""
    await assert_company(user, company_id)
    await check_and_increment(user["firm_id"], "chat")
    ctx = await build_ava_context(user["firm_id"], company_id, user)
    prompt = (
        f"Generate a short proactive morning briefing for {user['name']}. "
        f"Use the organisation context already provided in your system message. "
        f"Format: 3-5 bullet points, then a one-line recommendation. "
        f"Be concise and professional, in first person ('I have…', 'I noticed…')."
    )
    from ava_service import AVA_SYSTEM_PROMPT, _build_context
    sys = AVA_SYSTEM_PROMPT + _build_context(ctx)
    text = await generate_text(prompt, model_key="claude", system=sys)
    return {"briefing": text}


# --------------- usage caps ---------------

@api.get("/usage")
async def my_usage(user: dict = Depends(get_current_user)):
    return await usage_summary(user["firm_id"])


# --------------- seed (dev convenience, locked behind SEED_TOKEN) ---------------

@api.post("/_seed")
async def run_seed(x_seed_token: Optional[str] = Header(default=None, alias="X-Seed-Token")):
    expected = os.environ.get("SEED_TOKEN")
    if not expected or x_seed_token != expected:
        raise HTTPException(403, "Seed endpoint locked. Provide a valid X-Seed-Token header.")
    from seed import seed
    return await seed()


# --------------- mount ---------------

app.include_router(api)

_origins_raw = os.environ.get("CORS_ORIGINS", "")
_allowed_origins = [o.strip() for o in _origins_raw.split(",") if o.strip()]
if not _allowed_origins or _allowed_origins == ["*"]:
    # Refuse to silently fall back to wildcard in beta; log loudly.
    log.warning("CORS_ORIGINS is empty or '*'. Setting safe default — only the configured FRONTEND_URL will be allowed.")
    fe = os.environ.get("FRONTEND_URL", "").strip().rstrip("/")
    _allowed_origins = [fe] if fe else []

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=_allowed_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup():
    await ensure_indexes()
    # auto-seed if empty
    if await db.firms.count_documents({}) == 0:
        from seed import seed
        await seed()
        log.info("Auto-seeded demo data")
