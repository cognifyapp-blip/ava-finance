"""Seed Ava Finance OS with a demo firm + companies + invoices + approvals + workfeed."""
import asyncio
import random
from datetime import datetime, timedelta, timezone
from database import db, ensure_indexes
from models import (
    Firm, Company, User, Vendor, Customer, Invoice, Bill, BankAccount,
    BankTransaction, Approval, AvaTask, WorkfeedItem, AuditLog, AnomalyFlag,
    LineItem,
)
from auth import hash_password


def iso(dt: datetime) -> str:
    return dt.isoformat()


def days(n: int) -> str:
    return iso(datetime.now(timezone.utc) + timedelta(days=n))


DEMO_EMAIL = "sarah@brightline.co"
DEMO_PASSWORD = "Ava2026!"


async def reset() -> None:
    for c in ["firms", "companies", "users", "vendors", "customers", "invoices",
              "bills", "bank_accounts", "bank_transactions", "approvals",
              "ava_tasks", "workfeed", "audit_logs", "ava_conversations",
              "ava_messages"]:
        await db[c].delete_many({})


async def seed() -> dict:
    await ensure_indexes()
    await reset()

    # ===== Firm =====
    firm = Firm(name="Brightline Accounting", slug="brightline").model_dump()
    await db.firms.insert_one(firm)

    # ===== Companies =====
    companies = []
    for cname, industry, color in [
        ("Brightline Accounting", "Accounting", "amber"),
        ("Urban Construction Ltd", "Construction", "emerald"),
        ("Summit Developments", "Real Estate", "indigo"),
        ("Greenline Projects", "Renewable Energy", "teal"),
    ]:
        c = Company(
            firm_id=firm["id"], name=cname, legal_name=f"{cname} (Pty) Ltd",
            currency="ZAR", industry=industry, avatar_color=color, autonomy_level=3,
        ).model_dump()
        companies.append(c)
    await db.companies.insert_many(companies)
    main_co = companies[0]

    # ===== Users =====
    users = [
        User(
            firm_id=firm["id"], name="Sarah van der Merwe",
            email=DEMO_EMAIL,
            password_hash=hash_password(DEMO_PASSWORD),
            role="finance_manager",
            avatar_url="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&q=80",
            email_verified=True,
        ).model_dump(),
        User(
            firm_id=firm["id"], name="James Okafor",
            email="james@brightline.co",
            password_hash=hash_password(DEMO_PASSWORD),
            role="cfo",
            avatar_url="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80",
            email_verified=True,
        ).model_dump(),
        User(
            firm_id=firm["id"], name="Priya Naidoo",
            email="priya@brightline.co",
            password_hash=hash_password(DEMO_PASSWORD),
            role="procurement_manager",
            avatar_url="https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=200&q=80",
            email_verified=True,
        ).model_dump(),
        User(
            firm_id=firm["id"], name="Themba Mokoena",
            email="themba@brightline.co",
            password_hash=hash_password(DEMO_PASSWORD),
            role="accountant",
            avatar_url="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80",
            email_verified=True,
        ).model_dump(),
    ]
    await db.users.insert_many(users)

    # ===== Vendors =====
    vendor_names = [
        ("BuildTech Supplies", "construction", 0.15),
        ("Apex Logistics", "logistics", 0.42),  # bank changed -> high risk
        ("Metro Industrial", "manufacturing", 0.22),
        ("Delta Electrical", "electrical", 0.05),
        ("Nova Cement", "construction", 0.10),
        ("Orion Steel", "construction", 0.08),
        ("Quantum Office Supplies", "office", 0.03),
    ]
    vendors = []
    for v, cat, risk in vendor_names:
        vendors.append(Vendor(
            firm_id=firm["id"], company_id=main_co["id"], name=v,
            email=f"ap@{v.lower().replace(' ', '')}.co.za",
            vat_number=f"4{random.randint(100000000, 999999999)}",
            bank_account="****" + str(random.randint(1000, 9999)),
            bank_name=random.choice(["FNB", "Standard Bank", "ABSA", "Nedbank"]),
            category=cat, risk_score=risk,
        ).model_dump())
    await db.vendors.insert_many(vendors)

    # ===== Customers =====
    customers_data = [
        ("Urban Construction", 120500, 45),
        ("Summit Developments", 98300, 38),
        ("Greenline Projects", 76000, 32),
        ("Pacific Holdings", 45200, 12),
    ]
    customers = []
    for cname, _amt, _days in customers_data:
        customers.append(Customer(
            firm_id=firm["id"], company_id=main_co["id"], name=cname,
            email=f"finance@{cname.lower().replace(' ', '')}.co.za",
            payment_terms_days=30, credit_limit=500000,
        ).model_dump())
    await db.customers.insert_many(customers)

    # ===== Invoices (mostly payable, a few receivable overdue) =====
    invoices = []
    # 39 auto-approved AP invoices
    for i in range(39):
        v = random.choice(vendors)
        amt = round(random.uniform(2000, 35000), 2)
        vat = round(amt * 0.15, 2)
        invoices.append(Invoice(
            firm_id=firm["id"], company_id=main_co["id"], direction="payable",
            vendor_id=v["id"], vendor_name=v["name"],
            invoice_number=f"INV-{30000 + i}",
            po_number=f"PO-{10000 + i}",
            invoice_date=days(-random.randint(1, 5)),
            due_date=days(random.randint(7, 30)),
            subtotal=amt, vat=vat, total=amt + vat,
            line_items=[LineItem(description="Materials & services", quantity=1, unit_price=amt, amount=amt).model_dump()],
            status="auto_approved", confidence=round(random.uniform(0.92, 0.99), 2),
            ava_reasoning="Vendor, totals, VAT and PO match historical patterns. Auto-approved within policy.",
        ).model_dump())

    # Flagged invoices
    flagged = [
        Invoice(
            firm_id=firm["id"], company_id=main_co["id"], direction="payable",
            vendor_id=vendors[0]["id"], vendor_name="BuildTech Supplies",
            invoice_number="INV-33912", invoice_date=days(-1), due_date=days(14),
            subtotal=42173.91, vat=6326.09, total=48500.00,
            line_items=[LineItem(description="Cement (50 bags) + delivery", quantity=50, unit_price=843, amount=42150).model_dump()],
            status="needs_review", confidence=0.62,
            anomalies=[
                AnomalyFlag(code="missing_po", severity="high", message="No purchase order reference matches this invoice.").model_dump(),
                AnomalyFlag(code="amount_anomaly", severity="medium", message="Total is 28% above historical average for this vendor.").model_dump(),
            ],
            ava_reasoning="Vendor confirmed but PO is missing and amount deviates from historical pricing. Recommend procurement review.",
        ).model_dump(),
        Invoice(
            firm_id=firm["id"], company_id=main_co["id"], direction="payable",
            vendor_id=vendors[2]["id"], vendor_name="Metro Industrial",
            invoice_number="INV-44721", invoice_date=days(-2), due_date=days(20),
            subtotal=66347.83, vat=9952.17, total=76300.00,
            line_items=[LineItem(description="Industrial pumps (units)", quantity=4, unit_price=16586.96, amount=66347.83).model_dump()],
            status="needs_review", confidence=0.71,
            anomalies=[AnomalyFlag(code="amount_anomaly", severity="medium", message="Unit price 14% higher than previous order.").model_dump()],
            ava_reasoning="VAT and totals reconcile, but unit pricing is unusually high. Suggest finance review before approving.",
        ).model_dump(),
        Invoice(
            firm_id=firm["id"], company_id=main_co["id"], direction="payable",
            vendor_id=vendors[1]["id"], vendor_name="Apex Logistics",
            invoice_number="INV-44801", invoice_date=days(-1), due_date=days(15),
            subtotal=140869.57, vat=21130.43, total=162000.00,
            line_items=[LineItem(description="Q2 freight contract", quantity=1, unit_price=140869.57, amount=140869.57).model_dump()],
            status="blocked", confidence=0.48,
            anomalies=[
                AnomalyFlag(code="bank_changed", severity="high", message="Vendor bank account changed in last 7 days — verify directly with supplier.").model_dump(),
            ],
            ava_reasoning="Supplier requested bank change just before invoicing. This pattern is a common fraud vector — I have paused this invoice.",
        ).model_dump(),
        Invoice(
            firm_id=firm["id"], company_id=main_co["id"], direction="payable",
            vendor_id=vendors[3]["id"], vendor_name="Delta Electrical",
            invoice_number="INV-44102", invoice_date=days(-3), due_date=days(10),
            subtotal=33826.09, vat=5073.91, total=38900.00,
            line_items=[LineItem(description="Electrical installation services", quantity=1, unit_price=33826.09, amount=33826.09).model_dump()],
            status="needs_review", confidence=0.74,
            anomalies=[AnomalyFlag(code="new_supplier", severity="low", message="New supplier — first invoice received.").model_dump()],
            ava_reasoning="New supplier onboarding. Suggest finance verify supplier details before approving first payment.",
        ).model_dump(),
        Invoice(
            firm_id=firm["id"], company_id=main_co["id"], direction="payable",
            vendor_id=vendors[4]["id"], vendor_name="Nova Cement",
            invoice_number="INV-44310", invoice_date=days(-2), due_date=days(12),
            subtotal=20869.57, vat=3130.43, total=24000.00,
            line_items=[LineItem(description="Cement OPC 42.5N", quantity=30, unit_price=695.65, amount=20869.57).model_dump()],
            status="on_hold", confidence=0.55,
            anomalies=[AnomalyFlag(code="duplicate_suspected", severity="high", message="Possible duplicate of INV-44308 (same vendor, same week, similar amount).").model_dump()],
            ava_reasoning="Detected near-duplicate of invoice INV-44308. Holding until confirmed by accountant.",
        ).model_dump(),
    ]
    invoices.extend(flagged)

    # Receivable / overdue
    for cname, amt, dly in customers_data[:3]:
        cust = next(c for c in customers if c["name"] == cname)
        invoices.append(Invoice(
            firm_id=firm["id"], company_id=main_co["id"], direction="receivable",
            customer_id=cust["id"], customer_name=cname,
            invoice_number=f"AR-{random.randint(2000, 2999)}",
            invoice_date=days(-dly - 30), due_date=days(-dly),
            subtotal=amt / 1.15, vat=amt - amt / 1.15, total=amt,
            status="needs_review", confidence=0.9,
        ).model_dump())

    await db.invoices.insert_many(invoices)

    # ===== Bills (payment run) =====
    bills = []
    for i in range(12):
        v = random.choice(vendors)
        bills.append(Bill(
            firm_id=firm["id"], company_id=main_co["id"],
            vendor_name=v["name"], amount=round(random.uniform(5000, 40000), 2),
            due_date=days(random.randint(1, 7)), status="scheduled",
        ).model_dump())
    await db.bills.insert_many(bills)

    # ===== Bank account + transactions =====
    bank = BankAccount(
        firm_id=firm["id"], company_id=main_co["id"], name="Main operating account",
        bank="Standard Bank", account_number_masked="**** 4521", balance=1246000,
    ).model_dump()
    await db.bank_accounts.insert_one(bank)

    txns = []
    for i in range(20):
        amount = round(random.uniform(-50000, 80000), 2)
        txns.append(BankTransaction(
            firm_id=firm["id"], company_id=main_co["id"],
            bank_account_id=bank["id"], date=days(-i),
            description=random.choice(["EFT - Supplier payment", "Customer deposit", "Bank fee", "Salary run", "VAT remittance"]),
            amount=amount, reconciled=random.random() > 0.3,
        ).model_dump())
    await db.bank_transactions.insert_many(txns)

    # ===== Approvals =====
    approvals = [
        Approval(firm_id=firm["id"], company_id=main_co["id"],
            title="Invoice INV-33912 — BuildTech Supplies",
            subject_type="invoice", subject_id=flagged[0]["id"],
            assignee_role="procurement_manager", risk="high", confidence=0.62,
            amount=48500, reasoning="No PO and amount deviates 28% above historical average. Recommend procurement review."
        ).model_dump(),
        Approval(firm_id=firm["id"], company_id=main_co["id"],
            title="Payment Run — 12 Bills",
            subject_type="payment_run", risk="medium", confidence=0.88,
            amount=255400, reasoning="Weekly payment run prepared. All vendors validated. Awaiting finance manager approval before release."
        ).model_dump(),
        Approval(firm_id=firm["id"], company_id=main_co["id"],
            title="Bank detail change — Apex Logistics",
            subject_type="bank_change", subject_id=flagged[2]["id"],
            assignee_role="finance_manager", risk="high", confidence=0.42,
            amount=162000, reasoning="Vendor bank changed within 7 days of invoice. Verify with supplier directly before releasing."
        ).model_dump(),
        Approval(firm_id=firm["id"], company_id=main_co["id"],
            title="Invoice INV-44721 — Metro Industrial",
            subject_type="invoice", subject_id=flagged[1]["id"],
            assignee_role="finance_manager", risk="medium", confidence=0.71,
            amount=76300, reasoning="Pricing 14% above last order. Recommend confirming pricing update with vendor."
        ).model_dump(),
        Approval(firm_id=firm["id"], company_id=main_co["id"],
            title="Supplier new account — Delta Electrical",
            subject_type="supplier_account", subject_id=flagged[3]["id"],
            assignee_role="procurement_manager", risk="medium", confidence=0.74,
            amount=38900, reasoning="New supplier first payment. Verify bank details and registration documents."
        ).model_dump(),
        Approval(firm_id=firm["id"], company_id=main_co["id"],
            title="Duplicate suspected — Nova Cement INV-44310",
            subject_type="invoice", subject_id=flagged[4]["id"],
            assignee_role="accountant", risk="high", confidence=0.55,
            amount=24000, reasoning="Detected near-duplicate of INV-44308. Holding until confirmed."
        ).model_dump(),
        Approval(firm_id=firm["id"], company_id=main_co["id"],
            title="High-value invoice — exceeds R75k policy",
            subject_type="invoice", risk="medium", confidence=0.82,
            amount=85000, reasoning="Amount exceeds CFO approval threshold per policy."
        ).model_dump(),
    ]
    await db.approvals.insert_many(approvals)

    # ===== Ava tasks =====
    tasks = [
        AvaTask(firm_id=firm["id"], company_id=main_co["id"], title="Reconcile bank account – Main",
                status="completed", progress=100, confidence=0.96).model_dump(),
        AvaTask(firm_id=firm["id"], company_id=main_co["id"], title="Process supplier statements",
                status="in_progress", progress=62, confidence=0.88).model_dump(),
        AvaTask(firm_id=firm["id"], company_id=main_co["id"], title="Follow up on overdue invoices",
                status="completed", progress=100, confidence=0.94).model_dump(),
        AvaTask(firm_id=firm["id"], company_id=main_co["id"], title="Prepare weekly cash flow report",
                status="in_progress", progress=45, confidence=0.91).model_dump(),
        AvaTask(firm_id=firm["id"], company_id=main_co["id"], title="VAT validation checks",
                status="completed", progress=100, confidence=0.98).model_dump(),
    ]
    await db.ava_tasks.insert_many(tasks)

    # ===== Workfeed =====
    feed = []
    for inv in flagged:
        feed.append(WorkfeedItem(firm_id=firm["id"], company_id=main_co["id"],
            actor="ava", title=f"Flagged {inv['invoice_number']} for review",
            body=inv["ava_reasoning"], category="ap", confidence=inv["confidence"],
            risk="high" if any(a["severity"] == "high" for a in inv["anomalies"]) else "medium",
            subject_type="invoice", subject_id=inv["id"],
        ).model_dump())
    feed.append(WorkfeedItem(firm_id=firm["id"], company_id=main_co["id"],
        actor="ava", title="Auto-approved 39 invoices",
        body="All matched PO, vendor and VAT patterns within policy. Posted to ledger.",
        category="ap", confidence=0.96, risk="low").model_dump())
    feed.append(WorkfeedItem(firm_id=firm["id"], company_id=main_co["id"],
        actor="ava", title="Reconciled bank account – Main",
        body="14 of 18 transactions matched. 4 unexplained items raised for review.",
        category="bank", confidence=0.93, risk="low").model_dump())
    feed.append(WorkfeedItem(firm_id=firm["id"], company_id=main_co["id"],
        actor="ava", title="Cash flow forecast updated",
        body="Cash is projected to drop below R300,000 on 2 June without intervention.",
        category="cfo", confidence=0.86, risk="medium").model_dump())
    await db.workfeed.insert_many(feed)

    print(f"Seed complete. Login: {DEMO_EMAIL} / {DEMO_PASSWORD}")
    return {"firm_id": firm["id"], "email": DEMO_EMAIL, "password": DEMO_PASSWORD}


if __name__ == "__main__":
    asyncio.run(seed())
