# Utkarsh Finance — Target Architecture & Decision Records

## 1. System Architecture Overview

Utkarsh Finance uses a **modular monolith in a pnpm + Turborepo monorepo**:

- **One React SPA (`apps/web`)**: Single application hosting the preserved public website alongside lazy-loaded role-aware portals for **Customer** (`/customer/*`), **Staff** (`/staff/*`), and **Administration** (`/admin/*`), plus **Auth** (`/auth/*`).
- **One Modular Express API (`apps/api`)**: Versioned REST API under `/api/v1` with OpenAPI 3.1 contract, Joi validation on all inputs (params, query, body, webhooks, env), cookie-based sessions with CSRF protection, RBAC + object-level ownership enforcement, and SSE notification stream.
- **One Event-Driven Background Worker (`apps/worker`)**: Separate Node.js process consuming the PostgreSQL `outbox_events` table via `FOR UPDATE SKIP LOCKED` leasing, dispatching to BullMQ/Redis queues (and direct durable polling fallback), executing idempotent consumers (`consumed_events`), scheduled jobs (daily allocation, SLA escalations, retention, reconciliation), and DLQ management.
- **One Canonical PostgreSQL Database (`packages/db`)**: All business truth, optimistic concurrency (`version`), atomic daily allocation quotas, immutable submission snapshots, append-only histories, security audit logs, and transactional outbox live in PostgreSQL.
- **Redis (`ioredis` + BullMQ)**: Rate limiting, non-sensitive scoped cache/SSE pub-sub, and retryable job execution. Redis is **never** a system of record.

```text
                       ┌────────────────────────┐
                       │   apps/web (React 19)  │
                       │ Public | Auth | Portals│
                       └───────────┬────────────┘
                                   │ HTTPS + Cookies + CSRF
                                   ▼
┌──────────────┐       ┌────────────────────────┐       ┌─────────────────┐
│ Meta / SMS / │◄─────►│  apps/api (/api/v1)    │◄─────►│   PostgreSQL    │
│ Email / Pay  │       │ Express + Joi + Auth   │       │ Canonical SoT   │
│ Webhooks     │       │ + Domain Use Cases     │       │ + Outbox Table  │
└──────────────┘       └───────────┬────────────┘       └────────▲────────┘
                                   │                             │
                                   │ SSE / BullMQ                │ SKIP LOCKED
                                   ▼                             │ Relay + State
                       ┌────────────────────────┐                │
                       │      Redis 7           │◄───────────────┤
                       │ Rate Limit + Queues    │                │
                       └───────────▲────────────┘                │
                                   │                             │
                                   └──────► apps/worker ─────────┘
                                            Outbox Relay, Allocator,
                                            Notifications, SLA, Export
```

---

## 2. Package Dependency Boundaries

```text
apps/web   ───► packages/contracts, packages/ui
apps/api   ───► packages/config, packages/contracts, packages/domain, packages/db, packages/integrations
apps/worker───► packages/config, packages/contracts, packages/domain, packages/db, packages/integrations
packages/domain       ───► packages/contracts (ZERO Express, pg, Redis, or vendor SDK imports)
packages/db           ───► packages/contracts, packages/domain (ports), packages/config
packages/integrations ───► packages/contracts, packages/config
```

---

## 3. Architecture Decision Records (ADRs)

### ADR-001: pnpm 9 Workspaces + Turborepo Modular Monolith
- **Decision:** Migrate the single Vite React root app into `apps/web` inside a `pnpm` (`9.15.9`) workspace orchestrated by `turbo.json`, sharing `packages/*` across `apps/web`, `apps/api`, and `apps/worker`.
- **Rationale:** Matches Section 3 baseline, pins workspace resolution deterministically, allows separate API and worker containers from shared domain code, and keeps browser bundles isolated from server secrets/DB code.

### ADR-002: PostgreSQL (`pg`) + Versioned Forward SQL Migrations + Explicit Transactions
- **Decision:** Use `node-postgres` (`pg`) with explicit versioned SQL migration files (`packages/db/migrations/NNNN_*.sql`), a tracked `schema_migrations` table, typed SQL repository implementations, and explicit `withTransaction(client => ...)` units of work.
- **Rationale:** Provides direct, transparent SQL control for `SELECT ... FOR UPDATE SKIP LOCKED` lead allocation, partial unique indexes (`WHERE ended_at IS NULL`), `BIGINT` minor-unit currency (`paise`), UTC `TIMESTAMPTZ`, and predictable `EXPLAIN ANALYZE` tuning—with zero hidden ORM hooks or binary engine compatibility issues.

### ADR-003: Cookie Session Auth + Rotating Refresh Tokens + CSRF + TOTP MFA
- **Decision:** Issue short-lived signed JWT access cookies (`utk_access`, HttpOnly, SameSite=Lax, Secure in prod) paired with stateful hashed rotating refresh tokens in PostgreSQL (`sessions` table, `utk_refresh` HttpOnly cookie with reuse family revocation) and double-submit CSRF tokens (`utk_csrf` validated on mutating cookie-authenticated endpoints). Enforce TOTP MFA (with recovery codes) for all staff/admin roles (`STAFF`, `SUPPORT_AGENT`, `TEAM_LEAD`, `FINANCE_REVIEWER`, `AUDITOR`, `ADMIN`, `SUPER_ADMIN`).
- **Rationale:** Prevents token exfiltration from `localStorage`, supports instant session revocation on staff deactivation or logout-all, and stops cross-site request forgery.

### ADR-004: Transactional Outbox + Idempotent Consumer Registry
- **Decision:** Every state-changing domain service writes domain rows and inserts an `outbox_events` row inside the **same PostgreSQL transaction**. `apps/worker` polls/leases due outbox rows with `FOR UPDATE SKIP LOCKED`, dispatches jobs to BullMQ/handlers, and consumers record `(consumer_name, event_id)` in `consumed_events` atomically inside their target transaction.
- **Rationale:** Eliminates dual-write anomalies between DB commits and notifications/allocations/integrations, survives Redis/worker restarts, and guarantees at-least-once durable processing.

### ADR-005: Compliance-First Feature Flags & CSS Isolation
- **Decision:** Default `FEATURE_SENSITIVE_DOCUMENTS=false`, `FEATURE_LENDER_HANDOFF=false`, `FEATURE_CUSTOMER_PAYMENT_COLLECTION=false`, `FEATURE_REAL_SMS=false`, `FEATURE_REAL_EMAIL=false`. Keep existing public CSS intact (`index.css`, `Home.css`, `ApplyLoan.css`, `LoanDetails.css`) while scoping new portal UI styles under `.uf-portal` / `packages/ui` design tokens.
- **Rationale:** Protects the production public website from visual regressions while ensuring RBI Digital Lending / DPDP Act compliance gates remain enforced until verified legal/partner approval.
