# Utkarsh Finance — Milestone Implementation Checklist & Launch Blockers

## Milestone Progress Tracker

| Milestone | Scope | Status | Evidence / Verification |
|---|---|---|---|
| **M0 — Audit & Architecture** | Repository audit, ADRs, ERD, migration plan, implementation checklist | **Completed** | `docs/repository-audit.md`, `docs/architecture.md`, `docs/erd.md`, `docs/migration-plan.md` |
| **M1 — Monorepo & Foundation** | pnpm + Turborepo workspace, `apps/web` migration preserving SEO/routes/print, `apps/api` & `apps/worker` scaffolds, `packages/config` & `packages/contracts`, Docker Compose, CI, baseline tests | **Completed** | All 10 packages build/typecheck cleanly, `oxlint` 0 warnings, 14/14 Vitest workspace tasks pass, Docker PostgreSQL/Redis/Mailpit healthy |
| **M2 — DB, Auth, Outbox & Leads** | PostgreSQL schema & migrations, OTP/password/session/CSRF/MFA, RBAC matrix, audit log, outbox + worker relay, admin bootstrap, public enquiry/grievance API, Meta webhook & CSV import, Admin Lead table, synthetic seed | **Completed** | `apps/api/tests/integration-m2.test.ts` (OTP, MFA, CSRF, Meta HMAC webhook, CSV import), `apps/worker/tests/outbox-relay.test.ts`, idempotent seed (40 leads + 4 staff) |
| **M3 — Staff & Allocation Engine** | Staff invite/availability/scopes, `SKIP LOCKED` atomic round-robin/least-loaded allocator, daily quota + calendar, manual assign/reassign, staff dashboard, tasks/follow-ups, notification inbox + SSE, 40-lead concurrency test | **Completed** | `apps/api/tests/integration-m3-allocation.test.ts` (40-lead 2-worker concurrency: 10 each A/B/C, 0 leave, 10 queued, idempotent rerun, staff IDOR, deactivation revocation) |
| **M4 — Customer Journey & Case Review** | Customer onboarding, product catalog, versioned multi-step form + autosave + optimistic locking, cascading India locations, submit/timeline, Admin case workspace, feature-gated document workflow, lender handoff placeholder | **Completed** | `apps/api/tests/integration-m4-applications.test.ts` (cascading locations, optimistic lock `409`, zero-fee submit, IDOR denial, feature gates, internal note isolation), `task-470` (15/15 Turbo tasks passing) |
| **M5 — Support, Comms & Privacy** | Customer/Staff/Admin support tickets (internal notes isolated from customer views), SLA/escalations, SMS/Email adapters & Mailpit templates, communication preferences, consent & DPDP privacy requests | **Completed** | `apps/api/tests/integration-m5-support-privacy.test.ts` (internal-note isolation, SLA pause/breach sweep, IDOR, DPDP consents & privacy requests), `apps/worker/tests/outbox-relay.test.ts`, `task-586` (15/15 passing) |
| **M6 — Payments, Reports & Print/PDF** | Conditional payment records/reconciliation (`FEATURE_CUSTOMER_PAYMENT_COLLECTION=false`), verified receipt & acknowledgement print/PDF adapter, restricted lender outcome recording, admin analytics/CSV-safe exports, settings/integrations/retention | **Completed** | `apps/api/tests/integration-m6-payments-reports.test.ts` (disabled payment gate `403`, HMAC rejection, mismatch -> `RECONCILIATION_REQUIRED`, `FAILED -> SUCCESS_VERIFIED` block, verified receipt + IDOR, lender outcome evidence, CSV formula escaping, retention), `task-678` (15/15 passing) |
| **M7 — Hardening & E2E** | Security & IDOR tests, Playwright E2E (desktop + mobile), accessibility checks, monitoring/runbooks, backup/restore test, full verification report | **Completed** | `apps/api/tests/rate-limit.test.ts`, `e2e/` Playwright suite across desktop + mobile Chrome, `./scripts/maintenance/backup-restore-drill.sh` (0 drift), `docs/api/openapi.yaml`, `docs/security-and-compliance.md`, `docs/operations-runbook.md` |

---

## Launch-Blocker List (Requires Owner / Legal / Partner Confirmation)

> Non-blocking for local sandbox development; **must be resolved before enabling production flags or publishing live operational claims**.

1. **Regulatory Entity Role & Public Copy Alignment:** Confirm whether Utkarsh Finance Service acts strictly as a loan enquiry/facilitation service, DSA, or regulated LSP/NBFC; align `Navbar.jsx` (`"RBI Registered Financial Institution"`) and `Home.jsx` marketing badges/counters with verified registration documents.
2. **Authorized Lender Agreements & KFS Policy:** Confirm contracted regulated lender partners, product parameters, approved fee schedules, and borrower KFS/lender disclosures (`/lender-disclosures`).
3. **LSP Data Localization & Document Storage Approval:** Confirm whether borrower sensitive documents/financials are routed solely to lender-owned portals (`FEATURE_SENSITIVE_DOCUMENTS=false` default) or authorized for Utkarsh India-region private object storage with documented retention & legal sign-off.
4. **Payment Routing Policy:** Confirm `FEATURE_CUSTOMER_PAYMENT_COLLECTION=false` remains off (no intermediary fee on borrower per RBI Digital Lending Directions 2025) unless an explicit lender-authorized direct gateway flow is approved by counsel.
5. **Production Vendor Credentials:**
   - Meta App ID/Secret, Webhook Verify Token, Page Access Token (`leads_retrieval`).
   - DLT-registered Indian SMS provider (`SMS_SENDER_ID`, approved OTP/notification template IDs).
   - Transactional Email domain (`utkarshfinance.net` SPF/DKIM/DMARC verified).
   - Production hosting (India region PostgreSQL, Redis, S3-compatible object storage, secret manager).
