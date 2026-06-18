"""MongoDB connection (Motor) for Ava Finance OS."""
import os
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv
from pathlib import Path

load_dotenv(Path(__file__).parent / ".env")

MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]


async def ensure_indexes() -> None:
    await db.users.create_index("email", unique=True)
    await db.firms.create_index("slug", unique=True)
    for c in ["companies", "vendors", "customers", "invoices", "bills",
              "bank_accounts", "bank_transactions", "approvals", "ava_tasks",
              "workfeed", "audit_logs", "ava_conversations", "ava_messages"]:
        await db[c].create_index("firm_id")
    await db.invoices.create_index([("company_id", 1), ("invoice_number", 1)])
    await db.ava_messages.create_index("conversation_id")
    await db.llm_usage.create_index([("firm_id", 1), ("day", 1), ("kind", 1)], unique=True)
    await db.email_tokens.create_index([("email", 1), ("kind", 1), ("token_hash", 1)])
    await db.login_attempts.create_index("email", unique=True)
