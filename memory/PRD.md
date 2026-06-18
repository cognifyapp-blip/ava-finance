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

### Closed-alpha hardening (date: 2026-01)
- **/api/_seed locked** behind `X-Seed-Token` header (env `SEED_TOKEN`). Returns 403 without it.
- **JWT_SECRET rotated** to a strong 64-byte url-safe secret.
- **Invoice uploads now persist in MongoDB GridFS** (`storage.py` + `invoice_files` bucket). Local temp file is deleted after extraction. Survives container restarts/redeploys.
- **Per-firm daily LLM caps** (`usage.py`). Defaults: 200 chat msgs/day, 50 extractions/day per firm. Hits return HTTP 429. New endpoint `GET /api/usage` shows today's usage.
- **CORS allow-list** (env `CORS_ORIGINS`) replaces wildcard; app-level CORS verified via direct localhost test. NOTE: preview-environment Kubernetes ingress may still echo `*` — production deploys must lock CORS at ingress too.
- **Login brute-force protection** (`login_guard.py`): lock 15 min after 5 failed attempts per email; cleared on success or password reset. Verified end-to-end.
- **Email verification on registration** via Brevo. New users created with `email_verified=false`; login returns 403 until verified. `/verify-email` consumes the token, marks verified, returns JWT.
- **Password reset** via Brevo: `/forgot-password` (generic 200 always), `/reset-password` (validates one-time token, min 8 chars, clears lockouts). Generic responses prevent email enumeration.
- **Resend verification** endpoint `/auth/resend-verification` available; new pages on the frontend: `VerifyEmail`, `ForgotPassword`, `ResetPassword`. "Forgot password?" link added to login.
- Verified end-to-end: new firm registration yields empty dashboard (no leakage from Sarah's data).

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
