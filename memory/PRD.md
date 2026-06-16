# Ava Finance OS — PRD

## Vision
Multi-tenant, proactive "AI finance employee" inside accounting firms and SME finance teams.
Ava is a teammate, not software — she processes invoices, reconciles banking, flags fraud, escalates intelligently, with full audit trail.

## Architecture (implemented)
- Backend: FastAPI + Motor (MongoDB) + JWT auth + bcrypt + emergentintegrations (Claude Sonnet 4.5, GPT-5.2, Gemini 3 Pro)
- Frontend: React 19 + React Router 7 + Tailwind + Shadcn UI + Recharts + Sonner
- Multi-tenant: Firm → Companies (sub-tenant) → Users with roles
- Streaming SSE for Ava chat
- Real PDF/image invoice extraction via Gemini vision

## Personas
- Finance Manager (Sarah) — primary user
- CFO (James) — executive views, high-value approvals
- Procurement Manager (Priya) — supplier-related approvals
- Accountant (Themba) — reconciliation, day-to-day AP

## Core requirements (covered)
- JWT email/password auth + multi-tenant isolation
- Firm registration + Company switcher + role-based actions
- Dashboard: greeting, KPIs, Ava morning brief, cash flow chart, approvals queue, tasks Ava is working on, top overdue clients, Ava's insight card
- Ava Chat (streaming) with model picker, conversation history, organisational context injection
- Workfeed of all Ava + user actions
- Approvals Center with reasoning, confidence, risk, approve/reject/escalate
- Invoices list + detail + LLM vision extraction (Gemini)
- Bills (payment runs)
- Banking (accounts + transactions + reconcile)
- Receivables overdue tracking
- Reports (cash flow projection + ageing + Ava's executive summary)
- Contacts (vendors with risk + customers)
- Settings (autonomy level slider, team management)
- Audit trail explorer

## Implemented features (date: 2026-02)
- All routes scaffolded above ✅
- Seed: 4 companies, 4 users, 7 vendors, 4 customers, 44 invoices, 12 bills, 20 bank txns, 7 approvals, 5 tasks, 8 workfeed items
- Ava chat with Claude/GPT/Gemini swap mid-conversation
- LLM-powered briefing via /api/ava/briefing/{company_id}

## Backlog (P1)
- Email/SMS notifications when approval requested
- Real fraud detection ML model (currently heuristics)
- Bank feed integration (Plaid/Stitch)
- 2FA on login
- Per-company permissions matrix UI
- Approval policies engine (auto-route by amount/category)
- Per-user notification preferences
- Recurring AR reminders schedule

## P2
- White-label per firm
- Mobile app
- Slack/Teams integration for Ava DMs
- Vendor self-service portal
