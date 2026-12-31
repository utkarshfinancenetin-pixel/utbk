# Utkarsh Finance — Complete Phase Plan, Messaging Service, Not-Working Audit & Ideas

> Honest, end-to-end engineering status for **Utkarsh Finance** (`utkarsh-finance-monorepo`).
> Clearly separates **What's Working**, **What's NOT Working / Sandbox-Only**, **Phase-by-Phase Roadmap**, **Unified Messaging Service (Email + WhatsApp + SMS)**, and **Future Ideas**.

---

## 1. Honest Audit: What is NOT Working / Disabled / Sandbox-Only Right Now

| Area | Current State | Why / What's Needed |
|---|---|---|
| **Real SMS Delivery (OTP & Alerts)** | **NOT LIVE (Mock only)** | `MockSmsProvider` logs masked phone numbers in memory. `FEATURE_REAL_SMS=false`. Needs DLT-registered Indian SMS provider (`MSG91` / `Twilio` / `Gupshup`), `SMS_SENDER_ID`, and approved template IDs. |
| **Real Email Delivery** | **LOCAL SANDBOX (Mailpit only)** | Works locally at `http://localhost:18025`. `FEATURE_REAL_EMAIL=false`. Needs production provider (`AWS SES` / `Resend` / `Postmark`) + verified DNS (`SPF`, `DKIM`, `DMARC`) for `utkarshfinance.net`. |
| **WhatsApp Integration** | **NOT BUILT YET** | No `WhatsAppProvider` adapter, template registry channel (`WHATSAPP`), webhook handler, or opt-in consent check exists yet. |
| **Customer Document Uploads** | **DISABLED (Feature flag OFF)** | `MockDocumentStorageProvider` only generates fake `sandbox-storage://` URLs. `FEATURE_SENSITIVE_DOCUMENTS=false`. Needs India-region S3/R2 bucket, presigned URLs, magic-byte + malware scan pipeline, and legal approval. |
| **Lender Handoff / Real Approvals** | **DISABLED (Feature flag OFF)** | `FEATURE_LENDER_HANDOFF=false`. No live bank/NBFC API integration yet; outcomes can only be recorded manually with evidence by authorized admin. |
| **Customer Payment Collection** | **DISABLED (Feature flag OFF)** | `PAYMENT_PROVIDER=disabled`, `FEATURE_CUSTOMER_PAYMENT_COLLECTION=false`. Only sandbox HMAC webhook verifier exists. Must stay off until counsel confirms RBI Digital Lending compliance. |
| **Meta Lead Ads Live Sync** | **SANDBOX FALLBACK** | Webhook HMAC verification works, but without `META_ACCESS_TOKEN` it falls back to `SandboxMetaLeadAdsClient`. Needs live Meta App ID/Secret & `leads_retrieval` token. |
| **Google Sheets Mirror** | **DISABLED by default** | `GOOGLE_SHEET_SYNC_ENABLED=false`. One-way post-commit webhook exists in worker but is turned off until `GOOGLE_SHEET_WEB_APP_URL` is configured. |
| **Outbox DLQ Replay UI** | **API/DB Ready, NO UI** | Worker moves failed events to `DLQ`, but Admin Portal has no DLQ monitor/replay screen yet. |
| **Async Large CSV Exports** | **Sync only** | `report_exports` / `background_jobs` table exists, but large exports should run inside `apps/worker` with expiring signed download links. |
| **Staff Application View** | **Missing route in Staff Portal** | `/staff/applications/:id` is not wired inside `apps/staff/src/App.jsx` yet. |
| **Hindi / Regional Language (i18n)** | **English only** | Structure is ready (`preferred_language` on `users`), but translation files & language switcher UI are not built yet. |
| **Shared UI Package Extraction** | **Cross-app relative imports** | `apps/staff` and `apps/admin` currently import shared React code from `../../web/src/` instead of `packages/portal-shared`. |
| **Production Schema Cleanup** | **Dual tables still present** | Migrations `0005`–`0008` added consolidated tables (`locations`, `system_config`, `entity_events`, `background_jobs`, `mv_admin_dashboard_kpis`, 18 enums), but legacy tables aren't dropped yet. |

---

## 2. Phase-by-Phase Roadmap (What's Done → What's Next)

### ✅ Phase 0 — Architecture, Rules & Documentation (DONE)
- Repository audit, ERD, migration plan, OpenAPI 3.1 spec, security & compliance docs.
- `.agent/` agent knowledge folder + `AGENTS.md` + `PROJECT_MASTER_BLUEPRINT.md` + `roadmap/`.
- **NO `class` rule** enforced: all **64 classes** converted to `export function` factories + `isAppError` / `isBadInputError` type guards.

### ✅ Phase 1 — Monorepo & Infrastructure (DONE)
- `pnpm` + Turborepo workspace, Docker Compose (`PostgreSQL 16` on `55432`, `Redis 7` on `56379`, `Mailpit` on `11025`/`18025`).
- Shared packages: `@utkarsh/config`, `@utkarsh/contracts`, `@utkarsh/domain`, `@utkarsh/db`, `@utkarsh/integrations`, `@utkarsh/ui`, `@utkarsh/testing`.
- Express 4 API (`/api/v1`), Outbox Worker (`FOR UPDATE SKIP LOCKED`), Pino redacted logs, Redis rate limiting.

### ✅ Phase 2 — Auth, RBAC, Leads CRM & Allocation Engine (DONE)
- OTP + Password + TOTP MFA + HttpOnly/SameSite/CSRF sessions + device logout-all.
- Super Admin secure bootstrap script (`bootstrap:admin`) + synthetic seed (40 leads, 4 staff).
- Meta webhook HMAC verification, CSV lead import, duplicate handling, atomic round-robin/least-loaded allocator (40-lead concurrency tested).

### ✅ Phase 3 — 3 Separate Portals & Full-Screen Login UIs (DONE)
- **`apps/web`** (`5173`, `www.utkarshfinance.net`): Public site + Customer Portal.
- **`apps/staff`** (`5174`, `staff.utkarshfinance.net`): Standalone Staff Operations Portal.
- **`apps/admin`** (`5175`, `admin.utkarshfinance.net`): Standalone Admin & Compliance Portal.
- Full-screen (`100vh`) distinct login UIs (`customer` | `staff` | `admin`) via shared `AuthLayout` + `LoginPage`.
- Isolated cookies/sessions per domain (`ALLOWED_ORIGINS` covers all 3).

### ✅ Phase 4 — Admin Portal Polish, Charts & Animations (DONE)
- Admin Roles & RBAC Matrix (KPI strip, Inspect, Create Custom Role, Edit Role permissions).
- Admin Tasks & SLA Oversight (KPI strip, search, status filter, overdue highlight, pagination).
- All 9 unified Settings tabs (dedicated Dynamic Form publish modal + RBI/DPDP Compliance Gates checklist).
- `recharts` interactive visualizations on Admin Dashboard + `framer-motion` transitions across all 3 portals (`reducedMotion="user"`).

### ✅ Phase 5 — Schema Optimization Foundation (DONE — Expand Step)
- `0005_consolidated_schema.sql`: Role-wise `users`, `roles.permissions[]`, `locations`, `system_config`, `lead_events`, `application_events`, partial indexes.
- `0006_consolidate_applications.sql`: Dual-write `applications` (`draft_steps`, `completed_steps`, `lender_handoff`, `lender_outcome`) + `application_events`.
- `0007_domain_enums.sql`: **18 PostgreSQL & Prisma enums** matching `@utkarsh/contracts`.
- `0008_generic_scalable_schema.sql`: Generic `entity_events`, generic `background_jobs`, `pg_trgm` GIN search indexes, `mv_admin_dashboard_kpis` materialized view.

---

### 🔜 Phase 6 — Unified Messaging Service (`Email` + `WhatsApp` + `SMS` + `In-App`) (NEXT)
Goal: Build **one clean, provider-neutral Messaging Service** inside `packages/integrations/src/messaging/` + `apps/worker` so every portal & domain event triggers reliable, consent-aware, multi-channel messages.

- [ ] **Channel 1 — Email Adapter (Production):**
  - Replace/augment `MailpitEmailProvider` with real `ResendEmailProvider` or `AwsSesEmailProvider` (configurable via `EMAIL_PROVIDER`).
  - Handle bounce/complaint webhooks (`POST /api/v1/webhooks/communications/email`).
  - Responsive HTML + plain-text email templates (branded Utkarsh navy/orange, zero PII leakage).
- [ ] **Channel 2 — SMS Adapter (India DLT Ready):**
  - Add `Msg91SmsProvider` (or `TwilioSmsProvider`) implementing existing `SmsProvider` interface.
  - Store DLT `externalTemplateId` in `communication_templates` + per-template variable validation.
  - Delivery status callback webhook (`POST /api/v1/webhooks/communications/sms`).
- [ ] **Channel 3 — WhatsApp Business Adapter (NEW):**
  - Add `WhatsAppProvider` interface + `MockWhatsAppProvider` (dev) + `MetaCloudWhatsAppProvider` / `GupshupWhatsAppProvider` (prod).
  - Add `WHATSAPP` to `COMMUNICATION_CHANNELS` enum (both `@utkarsh/contracts` and PostgreSQL `communication_channel_enum`).
  - Support approved **template messages** (outside 24h window) + **session replies** (inside 24h window).
  - Separate **WhatsApp opt-in consent** flag & instant `STOP` / opt-out webhook handler (`POST /api/v1/webhooks/communications/whatsapp`).
  - Incoming WhatsApp message → auto-create or append to Support Ticket / Lead note!
- [ ] **Channel 4 — Smart Dispatcher & Fallback Engine (`apps/worker`):**
  - Priority/fallback chain (e.g., `OTP`: SMS → fallback Email; `Status Update`: In-App + WhatsApp → fallback SMS/Email).
  - Strict idempotency key: `(eventId, recipientId, templateKey, channel)`.
  - Per-user rate limit & quiet hours (`9 PM – 8 AM IST` suppress non-urgent promotional messages).
  - Retry with exponential backoff + jitter → `DLQ` with Admin replay button.
- [ ] **Admin Messaging Hub UI (`/admin/settings/communications`):**
  - Manage templates across **Email, SMS, WhatsApp, In-App** with live preview.
  - Channel health & delivery rate charts (`recharts`: Sent / Delivered / Bounced / Failed).
  - Test-send button (sandbox recipients only in non-prod).
  - Delivery logs search by phone/email/template/status.

---

### 🔜 Phase 7 — Portal Completeness & UX Polish
- [ ] **Staff Portal:** `/staff/applications/:id` read/assist view, live availability toggle + daily quota meter, dedicated Follow-ups Calendar view, real-time SSE lead-assigned toast alerts, `recharts` staff KPI chart.
- [ ] **Admin Portal:** Outbox/DLQ monitor + replay UI, bulk lead assign/close with dry-run preview, async `background_jobs` export downloads, location hierarchy CRUD (districts/cities/pincodes), server-side `/admin/tasks` filters, business holiday calendar editor.
- [ ] **Customer Portal:** Standalone `/help` & `/grievance` page, Hindi (`hi`) i18n toggle, draft auto-retry offline banner, CSAT ticket rating.

---

### 🔜 Phase 8 — Architecture & Performance Optimization
- [ ] Extract `packages/portal-shared` so `apps/staff` and `apps/admin` stop importing from `../../web/src/`.
- [ ] Wire `/admin/dashboard` KPIs to `mv_admin_dashboard_kpis` + scheduled concurrent refresh in `apps/worker`.
- [ ] Switch repository reads to consolidated tables (`users`, `roles`, `locations`, `system_config`, `entity_events`, `background_jobs`) and drop deprecated legacy tables (**68 → ~26–28 active tables**).
- [ ] Convert remaining `VARCHAR` status/role columns to the 18 PostgreSQL enum types created in `0007_domain_enums.sql`.
- [ ] Vite vendor chunk splitting (`apps/web` bundle <500 kB) + compress PNGs to WebP/AVIF.
- [ ] Progressively adopt **Radix / `shadcn/ui`** accessible primitives for modals, dropdowns, tabs, and popovers.

---

### 🔜 Phase 9 — Real Integrations, Security Hardening & Live Launch
- [ ] **Legal/Compliance Sign-Off:** Entity role confirmation, lender agreements, KFS & `/lender-disclosures` review, DPDP privacy notice & retention policy.
- [ ] **Live Vendor Credentials:** Meta Lead Ads (`leads_retrieval`), DLT SMS, Email DNS (`SPF`/`DKIM`/`DMARC`), WhatsApp Business API, India-region S3 object storage.
- [ ] **Production Deployment:** Separate domains (`www`, `staff`, `admin`, `api`), TLS, managed PostgreSQL 16 + PITR backups, Redis 7, secret manager, Prometheus/OpenTelemetry alerts.
- [ ] **Staging UAT & Smoke Tests:** Full E2E Playwright run against staging, backup-restore drill, zero-downtime migration verification.

---

## 3. High-Value Product & Engineering Ideas Backlog

### Customer Growth & Trust
- **Educational EMI & Loan Estimator:** Interactive `recharts` donut/bar chart (principal vs total interest, clearly labeled illustrative).
- **Guided Pre-Flight Document Checklist:** Interactive checklist explaining *why* each document is required before upload.
- **Smart Draft Resume:** Prominent banner showing exact step saved & IST timestamp across devices.
- **Click-to-WhatsApp Support CTA:** Verified business WhatsApp button on public pages & customer dashboard.

### Staff Productivity & CRM
- **Power-User Keyboard Shortcuts:** `J/K` next/prev lead, `C` log call, `T` create task, `Esc` close drawer.
- **1-Click Call Disposition Macros:** Compliant call scripts + quick outcomes (`Connected`, `Callback`, `No Answer`, `Opt-Out`).
- **Auto Shift Handover Digest:** End-of-day summary email/in-app report of pending follow-ups & escalations.
- **Duplicate Lead Flagging UI:** Let staff flag potential duplicates for Admin review (never silent merge).

### Admin Intelligence & Operations
- **Command Palette (`Cmd+K`):** Instant search across lead refs (`UTK-LD-*`), app refs (`UTK-APP-*`), customers, and settings.
- **Allocation Fairness Chart (`recharts`):** Compare daily quota vs assigned vs contacted per staff member.
- **Saved Filter Presets in URL:** Shareable filtered links for regional managers.
- **Webhook Health & Replay Dashboard:** Meta Lead Ads & WhatsApp sync lag, token expiry alerts, safe replay.
- **Anomaly Alerts:** Sudden OTP spike, elevated SMS bounce rate, or outbox lag alerts sent to Super Admin.
- **Monthly Partitioning:** Partition `audit_logs`, `entity_events`, and `payment_events` when table size exceeds 10M rows.
