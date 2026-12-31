# Utkarsh Finance — Platform Monorepo

Production-oriented **pnpm + Turborepo** modular monolith for **Utkarsh Finance** ([utkarshfinance.net](https://www.utkarshfinance.net/), MSME Udyam Reg: `UDYAM-UP-53-0047690`), unifying the preserved public React website with Customer, Staff, and Admin portals, PostgreSQL canonical storage, and an event-driven transactional outbox worker.

## Workspace Topology

- `apps/web` — Single React 19 + Vite UI preserving all public product/policy/enquiry pages and print/PDF slip workflows alongside role-based Customer, Staff, and Admin portals (`RTK Query`).
- `apps/api` — Express 4 TypeScript REST API (`/api/v1`) with Joi validation, Helmet/CORS/rate limiting, `scrypt` + HMAC OTP + HttpOnly/SameSite/CSRF sessions, TOTP MFA for internal staff/admin, and OpenAPI docs (`/api/v1/openapi.json`).
- `apps/worker` — Durable outbox relay (`FOR UPDATE SKIP LOCKED`), consumer deduplication (`consumed_events`), round-robin/least-loaded lead allocation consumer, template Mailpit/SMS dispatch, and periodic SLA breach sweeper.
- `packages/contracts` — Shared roles, granular permissions, state transitions, INR paise/IST helpers, and formula-injection-safe CSV escaping.
- `packages/domain` — Pure TypeScript domain services, RBAC/ownership policies, state machine guards, and cryptographic primitives.
- `packages/db` — Idempotent SQL migrations (`0001`–`0004`), PostgreSQL repositories, admin bootstrapper, and synthetic CRM dataset seeder.
- `packages/integrations` — Provider-neutral adapters for SMS, Email (`MailpitEmailProvider` / mock), Meta Lead Ads HMAC+Graph, Payment gateway HMAC webhook, and Google Sheets one-way mirror.
- `packages/ui` — Theme design tokens, accessible UI primitives, and shared print/PDF slip renderer (`PrintableDocumentSlip`).

## Prerequisites & Local Startup

```bash
# 1. Start PostgreSQL 16 (55432), Redis 7 (56379), and Mailpit (11025 / UI 18025)
corepack pnpm infra:up

# 2. Install workspace dependencies & copy environment template
corepack pnpm install
cp .env.example .env

# 3. Apply SQL migrations and optional synthetic development seed (40 leads, 4 staff)
corepack pnpm db:migrate
corepack pnpm db:seed

# 4. Bootstrap initial Super Admin (requires explicit credentials; never hardcoded defaults)
BOOTSTRAP_ADMIN_EMAIL=admin@utkarshfinance.test BOOTSTRAP_ADMIN_PASSWORD='StrongPassword!2026' corepack pnpm bootstrap:admin

# 5. Start Web UI (5173), API (4000), and Outbox Worker concurrently
corepack pnpm dev
```

## Verification & Maintenance Commands

```bash
corepack pnpm build       # Build all 10 workspace packages & production Vite bundle
corepack pnpm typecheck   # Strict TypeScript checking across apps and packages
corepack pnpm lint        # Oxlint static analysis across apps and packages
corepack pnpm test        # Unit + PostgreSQL/Redis integration tests across monorepo
corepack pnpm test:e2e    # Playwright desktop + mobile end-to-end browser tests
./scripts/maintenance/backup-restore-drill.sh  # Dump, restore, and count-reconcile Postgres drill
```

## Documentation Index

- [Repository Audit](docs/repository-audit.md)
- [System Architecture](docs/architecture.md)
- [PostgreSQL ERD](docs/erd.md)
- [Monorepo Migration Plan](docs/migration-plan.md)
- [Milestone Checklist & Launch-Blocker List](docs/implementation-checklist.md)
- [OpenAPI Contract](docs/api/openapi.yaml)
- [Workflow State Machines](docs/workflow-state-machines.md)
- [Durable Event Catalog](docs/event-catalog.md)
- [RBAC & Permissions Matrix](docs/permissions-matrix.md)
- [External Provider & Flag Setup](docs/provider-setup.md)
- [Security, Privacy (DPDP) & RBI Directions Safeguards](docs/security-and-compliance.md)
- [Operations, Monitoring & Backup Runbook](docs/operations-runbook.md)
