# Ava Finance OS — PRD

## Original Problem Statement
Import the GitHub repo `https://github.com/cognifyapp-blip/ava-finance.git` and get it running as-is (user had trouble importing via UI). Do not replace anything from the repo.

## Vision
Multi-tenant, proactive "AI finance employee" inside accounting firms and SME finance teams. Ava processes invoices, reconciles banking, flags anomalies, escalates intelligently, with a full audit trail.

## Architecture
- Backend: FastAPI + Motor (MongoDB) + JWT (bcrypt) + emergentintegrations (Claude Sonnet 4.5 / GPT-5.2 / Gemini 3 Pro)
- Frontend: React 19 + React Router 7 + Tailwind + Shadcn UI + Recharts + Sonner
- Multi-tenant: Firm → Companies → Users with roles
- Streaming SSE for Ava chat
- PDF/image invoice extraction via Gemini vision

## Personas
- Finance Manager (Sarah) — primary user
- CFO (James) — executive views, high-value approvals
- Procurement Manager (Priya) — supplier-related approvals
- Accountant (Themba) — reconciliation, day-to-day AP

## What's been implemented (date: 2026-01)
- Cloned repo from GitHub and merged into /app preserving protected envs
- Installed Python deps (`requirements.txt`) and JS deps (`yarn install`)
- Added required env keys to `/app/backend/.env`: `EMERGENT_LLM_KEY`, `JWT_SECRET`, `JWT_ALGORITHM`, `JWT_EXPIRE_HOURS`
- Backend up on :8001, frontend up on :3000 via supervisor
- Auto-seed runs on first startup (4 companies, 4 users, 7 vendors, 4 customers, 44 invoices, 12 bills, 20 bank txns, 7 approvals, 5 tasks, 8 workfeed items)
- Verified `/api/` health and `/api/auth/login` returning JWT + 4 companies for sarah@brightline.co

## Backlog (P1)
- Email/SMS notifications when approval requested
- Real fraud detection ML model (currently heuristics)
- Bank feed integration (Plaid/Stitch)
- 2FA on login
- Per-company permissions matrix UI
- Approval policies engine (auto-route by amount/category)

## P2
- White-label per firm
- Mobile app
- Slack/Teams integration for Ava DMs
- Vendor self-service portal

## Next Action Items
- Full E2E test pass via testing_agent_v3 (login, dashboard, invoices, Ava chat streaming, approvals)
- Validate Gemini invoice extraction works against a sample PDF
