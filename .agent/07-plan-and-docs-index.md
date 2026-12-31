# 07 — Master Plan, Milestones & Docs Index

## Implementation Plan Status (M0–M7)

Per [`docs/implementation-checklist.md`](../docs/implementation-checklist.md):

| Milestone | Scope | Status |
|---|---|---|
| **M0** | Repository audit, ADRs, ERD, migration plan, checklist | Completed |
| **M1** | pnpm + Turborepo monorepo, `apps/web`, `apps/api`, `apps/worker`, shared packages, Docker Compose, CI | Completed |
| **M2** | PostgreSQL schema/migrations, OTP/session/CSRF/MFA auth, RBAC, audit, outbox/worker, leads, Meta webhook, CSV import | Completed |
| **M3** | Staff invite/availability/scopes, `SKIP LOCKED` atomic allocator (40-lead concurrency), tasks/follow-ups, notifications/SSE | Completed |
| **M4** | Customer onboarding, product catalog, versioned multi-step form + autosave + optimistic locking, locations, admin review | Completed |
| **M5** | Support tickets (internal-note isolation), SLA sweep, SMS/Email Mailpit adapters, DPDP consents & privacy requests | Completed |
| **M6** | Conditional payment records/reconciliation (disabled by default), verified receipt/print slip, lender outcomes, reports/exports | Completed |
| **M7** | Hardening, security/IDOR tests, Playwright E2E (desktop + mobile), runbooks, backup/restore drill | Completed |

## Open Launch Blockers (Before Production Flags / Live Claims)

1. Confirm regulated/contracted entity role (enquiry/facilitation vs DSA vs LSP/NBFC) & align public marketing badges/copy.
2. Confirm authorized lender agreements, KFS policy, and `/lender-disclosures`.
3. Confirm LSP data localization & whether sensitive document uploads are allowed (`FEATURE_SENSITIVE_DOCUMENTS=false` default).
4. Confirm payment routing policy (`FEATURE_CUSTOMER_PAYMENT_COLLECTION=false` default — no intermediary borrower fees).
5. Provision production vendor credentials: Meta (`leads_retrieval`), DLT-registered Indian SMS, verified Email domain (SPF/DKIM/DMARC), India-region hosting & secret manager.

## Regulatory References (For Legal/Compliance Review)

- **RBI (Digital Lending) Directions, 2025:** https://www.rbi.org.in/scripts/BS_ViewMasDirections.aspx?id=12848
- **DPDP Rules, 2025 (MeitY):** https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf

## Which `docs/` File to Read for Each Task

| Task / Area | Read this doc |
|---|---|
| Architecture & boundaries | [`docs/architecture.md`](../docs/architecture.md) |
| Database tables, relations, FKs | [`docs/erd.md`](../docs/erd.md) |
| API endpoints & schemas | [`docs/api/openapi.yaml`](../docs/api/openapi.yaml) |
| Lead / Application / Ticket / Payment states | [`docs/workflow-state-machines.md`](../docs/workflow-state-machines.md) |
| Outbox events, payloads & consumers | [`docs/event-catalog.md`](../docs/event-catalog.md) |
| Roles, permissions & scopes | [`docs/permissions-matrix.md`](../docs/permissions-matrix.md) |
| SMS / Email / Meta / Storage / Payment setup | [`docs/provider-setup.md`](../docs/provider-setup.md) |
| Security, DPDP privacy & RBI safeguards | [`docs/security-and-compliance.md`](../docs/security-and-compliance.md) |
| Monitoring, alerts, backups & rollback | [`docs/operations-runbook.md`](../docs/operations-runbook.md) |
| Milestone status & launch blockers | [`docs/implementation-checklist.md`](../docs/implementation-checklist.md) |
| Legacy-to-monorepo migration history | [`docs/migration-plan.md`](../docs/migration-plan.md) & [`docs/repository-audit.md`](../docs/repository-audit.md) |
