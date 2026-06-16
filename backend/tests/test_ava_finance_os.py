"""Comprehensive backend test suite for Ava Finance OS."""
import os
import json
import time
import requests
import pytest

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://ava-employee-1.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

DEMO_EMAIL = "sarah@brightline.co"
DEMO_PASSWORD = "Ava2026!"


# --------- Fixtures ---------

@pytest.fixture(scope="session")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def login_payload(session):
    r = session.post(f"{API}/auth/login", json={"email": DEMO_EMAIL, "password": DEMO_PASSWORD})
    assert r.status_code == 200, r.text
    return r.json()


@pytest.fixture(scope="session")
def token(login_payload):
    return login_payload["access_token"]


@pytest.fixture(scope="session")
def auth(token):
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="session")
def main_company_id(login_payload):
    # main company is Brightline Accounting (the seeded one with data)
    for c in login_payload["companies"]:
        if c["name"] == "Brightline Accounting":
            return c["id"]
    return login_payload["companies"][0]["id"]


# --------- Health ---------

def test_health(session):
    r = session.get(f"{API}/")
    assert r.status_code == 200
    assert r.json().get("service") == "Ava Finance OS"


# --------- Auth ---------

def test_login_success(login_payload):
    assert login_payload["access_token"]
    assert login_payload["user"]["email"] == DEMO_EMAIL
    assert login_payload["user"]["role"] == "finance_manager"
    assert login_payload["firm"]["name"] == "Brightline Accounting"
    assert len(login_payload["companies"]) == 4


def test_login_bad_password(session):
    r = session.post(f"{API}/auth/login", json={"email": DEMO_EMAIL, "password": "wrong"})
    assert r.status_code == 401


def test_me_with_token(session, auth):
    r = session.get(f"{API}/auth/me", headers=auth)
    assert r.status_code == 200
    j = r.json()
    assert j["user"]["email"] == DEMO_EMAIL
    assert len(j["companies"]) == 4


def test_me_without_token(session):
    s = requests.Session()  # no header
    r = s.get(f"{API}/auth/me")
    assert r.status_code == 401


# --------- Companies / multi-tenant ---------

def test_list_companies(session, auth):
    r = session.get(f"{API}/companies", headers=auth)
    assert r.status_code == 200
    cos = r.json()
    assert len(cos) == 4


def test_company_isolation(session, auth):
    r = session.get(f"{API}/dashboard/non-existent-id", headers=auth)
    assert r.status_code == 404


# --------- Dashboard ---------

def test_dashboard(session, auth, main_company_id):
    r = session.get(f"{API}/dashboard/{main_company_id}", headers=auth)
    assert r.status_code == 200
    d = r.json()
    k = d["kpis"]
    for key in ["invoices_processed_today", "invoices_auto_approved", "bills_count",
                "bills_total", "cash_position", "overdue_total"]:
        assert key in k
    assert len(d["morning_brief"]["items"]) == 5
    assert len(d["approvals"]) >= 5
    assert len(d["tasks"]) >= 3
    assert len(d["cash_flow"]) == 24
    assert isinstance(d["top_overdue_clients"], list)


# --------- Invoices ---------

def test_invoices_payable(session, auth, main_company_id):
    r = session.get(f"{API}/invoices/{main_company_id}?direction=payable", headers=auth)
    assert r.status_code == 200
    invs = r.json()
    assert len(invs) >= 40


def test_invoices_needs_review(session, auth, main_company_id):
    r = session.get(f"{API}/invoices/{main_company_id}?status_filter=needs_review", headers=auth)
    assert r.status_code == 200
    assert len(r.json()) >= 5


def test_invoice_detail(session, auth, main_company_id):
    r = session.get(f"{API}/invoices/{main_company_id}?status_filter=needs_review", headers=auth)
    inv_id = r.json()[0]["id"]
    r2 = session.get(f"{API}/invoice/{inv_id}", headers=auth)
    assert r2.status_code == 200
    detail = r2.json()
    assert "anomalies" in detail
    assert "ava_reasoning" in detail


# --------- Approvals ---------

def test_approvals_list(session, auth, main_company_id):
    r = session.get(f"{API}/approvals/{main_company_id}", headers=auth)
    assert r.status_code == 200
    assert len(r.json()) >= 7


def test_approval_decide_and_audit(session, auth, main_company_id):
    # find a pending invoice-linked approval
    r = session.get(f"{API}/approvals/{main_company_id}", headers=auth)
    approvals = r.json()
    target = next((a for a in approvals if a.get("subject_type") == "invoice" and a.get("subject_id")), approvals[0])
    appr_id = target["id"]
    subject_id = target.get("subject_id")

    r2 = session.post(f"{API}/approval/{appr_id}/decide", headers=auth,
                      json={"decision": "approved", "note": "test"})
    assert r2.status_code == 200
    assert r2.json().get("ok") is True

    # verify approval status updated
    r3 = session.get(f"{API}/approvals/{main_company_id}?status_filter=approved", headers=auth)
    assert any(a["id"] == appr_id for a in r3.json())

    # if invoice-linked, invoice status should be 'approved'
    if subject_id and target.get("subject_type") == "invoice":
        inv = session.get(f"{API}/invoice/{subject_id}", headers=auth).json()
        assert inv["status"] == "approved"

    # audit log entry
    r4 = session.get(f"{API}/audit/{main_company_id}", headers=auth)
    assert r4.status_code == 200
    logs = r4.json()
    assert any(L["action"] == "approval.approved" and L["actor_name"] == "Sarah van der Merwe" for L in logs)


# --------- Bills / Bank / Vendors / Customers / Workfeed / Tasks ---------

@pytest.mark.parametrize("path", ["bills", "bank/accounts", "bank/transactions", "vendors", "customers", "workfeed", "tasks"])
def test_resource_lists(session, auth, main_company_id, path):
    r = session.get(f"{API}/{path}/{main_company_id}", headers=auth)
    assert r.status_code == 200, f"{path}: {r.text}"
    data = r.json()
    assert isinstance(data, list)
    assert len(data) > 0, f"{path} returned empty"


# --------- Bank reconcile ---------

def test_bank_reconcile(session, auth, main_company_id):
    txns = session.get(f"{API}/bank/transactions/{main_company_id}", headers=auth).json()
    # find an unreconciled one
    target = next((t for t in txns if not t.get("reconciled")), txns[0])
    r = session.post(f"{API}/bank/reconcile/{target['id']}", headers=auth)
    assert r.status_code == 200
    txns2 = session.get(f"{API}/bank/transactions/{main_company_id}", headers=auth).json()
    found = next(t for t in txns2 if t["id"] == target["id"])
    assert found["reconciled"] is True


# --------- Autonomy ---------

def test_autonomy_update(session, auth, main_company_id):
    r = session.put(f"{API}/company/{main_company_id}/autonomy", headers=auth, json={"autonomy_level": 4})
    assert r.status_code == 200
    assert r.json().get("autonomy_level") == 4


def test_autonomy_invalid(session, auth, main_company_id):
    r = session.put(f"{API}/company/{main_company_id}/autonomy", headers=auth, json={"autonomy_level": 7})
    assert r.status_code == 400


# --------- Ava chat (streaming SSE) ---------

def test_ava_models(session, auth):
    r = session.get(f"{API}/ava/models", headers=auth)
    assert r.status_code == 200
    models = r.json()
    assert len(models) == 3
    keys = {m["key"] for m in models}
    assert keys == {"claude", "gpt", "gemini"}


def test_ava_chat_stream_and_persistence(auth, main_company_id):
    headers = {**auth, "Accept": "text/event-stream"}
    payload = {"message": "Hello", "company_id": main_company_id, "model": "claude"}
    conv_id = None
    delta_count = 0
    done = False
    with requests.post(f"{API}/ava/chat", headers=headers, json=payload, stream=True, timeout=90) as r:
        assert r.status_code == 200
        event = None
        for line in r.iter_lines(decode_unicode=True):
            if line is None:
                continue
            if line.startswith("event:"):
                event = line.split(":", 1)[1].strip()
            elif line.startswith("data:"):
                data = line[5:].strip()
                if event == "conv":
                    conv_id = data
                elif event == "delta":
                    delta_count += 1
                elif event == "done":
                    done = True
                    break

    assert conv_id, "conversation_id missing"
    assert delta_count > 0, "no delta events streamed"
    assert done

    # Persistence
    convs = requests.get(f"{API}/ava/conversations/{main_company_id}", headers=auth).json()
    assert any(c["id"] == conv_id for c in convs)
    msgs = requests.get(f"{API}/ava/messages/{conv_id}", headers=auth).json()
    roles = [m["role"] for m in msgs]
    assert "user" in roles and "assistant" in roles


def test_ava_briefing(auth, main_company_id):
    r = requests.post(f"{API}/ava/briefing/{main_company_id}", headers=auth, timeout=120)
    assert r.status_code == 200
    text = r.json().get("briefing", "")
    assert text and isinstance(text, str) and len(text) > 20


# --------- User RBAC ---------

def test_user_create_forbidden(session, auth):
    # sarah is finance_manager, not admin -> should be 403
    r = session.post(f"{API}/users", headers=auth, json={
        "name": "Test User", "email": "TEST_newuser@example.com",
        "password": "Pass1234!", "role": "viewer",
    })
    assert r.status_code == 403
