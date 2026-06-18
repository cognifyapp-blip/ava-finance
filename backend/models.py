"""
Ava Finance OS — Pydantic models for multi-tenant finance OS.
All documents extend BaseDocument and use string UUIDs (no ObjectId in payloads).
"""
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any, Literal
from pydantic import BaseModel, Field, EmailStr, ConfigDict
import uuid


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_id() -> str:
    return str(uuid.uuid4())


class BaseDoc(BaseModel):
    """Base document with UUID id and timestamps. Stored as plain dict in Mongo (no _id)."""
    model_config = ConfigDict(extra="ignore", populate_by_name=True)

    id: str = Field(default_factory=new_id)
    created_at: str = Field(default_factory=now_iso)
    updated_at: str = Field(default_factory=now_iso)


# ===== Tenancy =====

class Firm(BaseDoc):
    name: str
    slug: str
    subscription_plan: str = "beta"


class Company(BaseDoc):
    """Client company (sub-tenant) belonging to a firm."""
    firm_id: str
    name: str
    legal_name: Optional[str] = None
    currency: str = "ZAR"
    vat_number: Optional[str] = None
    industry: Optional[str] = None
    avatar_color: str = "amber"
    autonomy_level: int = 3  # 1-5


Role = Literal["admin", "cfo", "finance_manager", "procurement_manager", "accountant", "viewer"]


class User(BaseDoc):
    firm_id: str
    email: EmailStr
    name: str
    password_hash: str
    role: Role = "accountant"
    avatar_url: Optional[str] = None
    # Companies this user can access (empty = all in firm)
    company_ids: List[str] = Field(default_factory=list)
    active: bool = True
    email_verified: bool = False
    verified_at: Optional[str] = None


class UserPublic(BaseModel):
    id: str
    firm_id: str
    email: str
    name: str
    role: str
    avatar_url: Optional[str] = None
    company_ids: List[str] = []
    email_verified: bool = False


# ===== Finance entities =====

class Vendor(BaseDoc):
    firm_id: str
    company_id: str
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    vat_number: Optional[str] = None
    bank_account: Optional[str] = None
    bank_name: Optional[str] = None
    category: Optional[str] = None
    risk_score: float = 0.0  # 0-1, higher = riskier
    notes: Optional[str] = None


class Customer(BaseDoc):
    firm_id: str
    company_id: str
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    payment_terms_days: int = 30
    credit_limit: float = 0.0


class LineItem(BaseModel):
    description: str
    quantity: float = 1
    unit_price: float = 0
    amount: float = 0


InvoiceStatus = Literal[
    "processing", "needs_review", "approved", "rejected", "paid",
    "auto_approved", "blocked", "on_hold"
]


class AnomalyFlag(BaseModel):
    code: str  # e.g. "missing_po", "duplicate_suspected", "vat_anomaly", "bank_changed"
    severity: Literal["low", "medium", "high"]
    message: str


class Invoice(BaseDoc):
    firm_id: str
    company_id: str
    direction: Literal["payable", "receivable"] = "payable"
    vendor_id: Optional[str] = None
    vendor_name: Optional[str] = None
    customer_id: Optional[str] = None
    customer_name: Optional[str] = None
    invoice_number: str
    po_number: Optional[str] = None
    invoice_date: str
    due_date: Optional[str] = None
    currency: str = "ZAR"
    subtotal: float = 0
    vat: float = 0
    total: float = 0
    line_items: List[LineItem] = Field(default_factory=list)
    status: InvoiceStatus = "processing"
    confidence: float = 0.95  # 0-1
    anomalies: List[AnomalyFlag] = Field(default_factory=list)
    ava_reasoning: Optional[str] = None
    assigned_to: Optional[str] = None  # user id
    source_file: Optional[str] = None  # path or url
    extracted_raw: Optional[Dict[str, Any]] = None


class Bill(BaseDoc):
    """A scheduled payable (could mirror an invoice). For payment runs."""
    firm_id: str
    company_id: str
    invoice_id: Optional[str] = None
    vendor_name: str
    amount: float
    currency: str = "ZAR"
    due_date: str
    status: Literal["scheduled", "paid", "on_hold", "needs_approval"] = "scheduled"


class BankAccount(BaseDoc):
    firm_id: str
    company_id: str
    name: str
    bank: str
    account_number_masked: str
    currency: str = "ZAR"
    balance: float = 0


class BankTransaction(BaseDoc):
    firm_id: str
    company_id: str
    bank_account_id: str
    date: str
    description: str
    amount: float  # positive in, negative out
    currency: str = "ZAR"
    matched_invoice_id: Optional[str] = None
    reconciled: bool = False
    category: Optional[str] = None
    flag: Optional[str] = None  # 'unexplained' | 'duplicate' | None


# ===== Workflow =====

RiskLevel = Literal["low", "medium", "high"]


class Approval(BaseDoc):
    firm_id: str
    company_id: str
    title: str
    subject_type: Literal["invoice", "payment_run", "bank_change", "supplier_account"]
    subject_id: Optional[str] = None
    requested_by: str = "ava"  # user id or "ava"
    assignee_role: Role = "finance_manager"
    assignee_id: Optional[str] = None
    risk: RiskLevel = "medium"
    confidence: float = 0.85
    amount: Optional[float] = None
    currency: str = "ZAR"
    reasoning: str = ""
    status: Literal["pending", "approved", "rejected", "escalated"] = "pending"
    decided_by: Optional[str] = None
    decided_at: Optional[str] = None
    decision_note: Optional[str] = None


TaskStatus = Literal["queued", "in_progress", "completed", "blocked"]


class AvaTask(BaseDoc):
    firm_id: str
    company_id: str
    title: str
    description: Optional[str] = None
    status: TaskStatus = "queued"
    progress: int = 0  # 0-100
    confidence: float = 0.9
    started_at: Optional[str] = None
    completed_at: Optional[str] = None
    related_subject: Optional[Dict[str, Any]] = None  # {type, id}


class WorkfeedItem(BaseDoc):
    firm_id: str
    company_id: str
    actor: Literal["ava", "user", "system"] = "ava"
    user_id: Optional[str] = None
    title: str
    body: Optional[str] = None
    category: Literal["ap", "ar", "bank", "fraud", "cfo", "system", "approval"] = "ap"
    confidence: float = 0.9
    risk: RiskLevel = "low"
    subject_type: Optional[str] = None
    subject_id: Optional[str] = None


class AuditLog(BaseDoc):
    firm_id: str
    company_id: Optional[str] = None
    actor: str  # user_id or 'ava'
    actor_name: str
    action: str
    entity_type: str
    entity_id: Optional[str] = None
    summary: str
    details: Optional[Dict[str, Any]] = None


# ===== Ava conversation =====

class AvaConversation(BaseDoc):
    firm_id: str
    company_id: str
    user_id: str
    title: str = "New conversation"
    last_message_at: str = Field(default_factory=now_iso)


class AvaMessage(BaseDoc):
    conversation_id: str
    firm_id: str
    company_id: str
    role: Literal["user", "assistant", "system"] = "user"
    user_id: Optional[str] = None
    content: str
    model: Optional[str] = None
    meta: Optional[Dict[str, Any]] = None


# ===== Request / Response payloads =====

class RegisterFirmRequest(BaseModel):
    firm_name: str
    admin_name: str
    admin_email: EmailStr
    password: str
    company_name: Optional[str] = None


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class VerifyEmailRequest(BaseModel):
    email: EmailStr
    token: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    token: str
    new_password: str


class ResendVerificationRequest(BaseModel):
    email: EmailStr


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserPublic
    firm: Firm
    companies: List[Company]


class CompanyCreate(BaseModel):
    name: str
    legal_name: Optional[str] = None
    currency: str = "ZAR"
    industry: Optional[str] = None
    vat_number: Optional[str] = None


class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: Role = "accountant"
    company_ids: List[str] = []


class ChatRequest(BaseModel):
    conversation_id: Optional[str] = None
    message: str
    model: Optional[str] = None  # 'claude' | 'gpt' | 'gemini'
    company_id: str


class ApprovalDecision(BaseModel):
    decision: Literal["approved", "rejected", "escalated"]
    note: Optional[str] = None


class InvoiceCreate(BaseModel):
    company_id: str
    direction: Literal["payable", "receivable"] = "payable"
    vendor_name: Optional[str] = None
    customer_name: Optional[str] = None
    invoice_number: str
    po_number: Optional[str] = None
    invoice_date: str
    due_date: Optional[str] = None
    currency: str = "ZAR"
    subtotal: float = 0
    vat: float = 0
    total: float = 0
    line_items: List[LineItem] = []


class AutonomySettings(BaseModel):
    autonomy_level: int  # 1-5
