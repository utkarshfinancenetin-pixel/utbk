# 02 — Architecture

**One repository. 3 separate portal apps (separate domains & isolated sessions). One modular Node/Express API. One background worker. One PostgreSQL canonical database.** (Modular monolith backend — NOT microservices.)

## Monorepo Workspace Layout

```text
Utkarsh Finance (pnpm + Turborepo)
├── apps/
│   ├── web/        # Public Website + Customer Portal (5173, www.utkarshfinance.net)
│   ├── staff/      # Standalone Staff Portal (5174, staff.utkarshfinance.net)
│   ├── admin/      # Standalone Admin Portal (5175, admin.utkarshfinance.net)
│   ├── api/        # Express 4 REST API (/api/v1), OpenAPI at /api/v1/openapi.json
│   └── worker/     # Durable outbox relay (FOR UPDATE SKIP LOCKED), consumers, SLA sweeper
├── packages/
│   ├── contracts/  # Shared DTOs, roles, permissions, state transitions, error factories, INR/IST helpers
│   ├── domain/     # Pure TypeScript domain services, RBAC/ownership policies, state machine guards
│   ├── db/         # Prisma client, SQL migrations (0001–0004), repositories, seed & admin bootstrap
│   ├── integrations/ # Provider-neutral adapters (SMS, Email/Mailpit, Meta HMAC+Graph, Storage, Payments, Sheets)
│   ├── ui/         # Design tokens (tokens.css), shared accessible UI primitives, PrintableDocumentSlip
│   ├── config/     # Validated environment config loader
│   └── testing/    # Shared test fixtures & factories
├── infra/compose/  # Local Docker Compose (PostgreSQL 16, Redis 7, Mailpit)
├── e2e/            # Playwright desktop + mobile E2E tests
├── scripts/        # Dev runner, maintenance & backup-restore drill scripts
├── docs/           # Detailed engineering specs & OpenAPI YAML
└── .agent/         # Agent knowledge base (this folder)
```

## HTTP Request Lifecycle (`apps/api`)

```text
HTTP Request
 -> requestIdMiddleware (X-Request-Id)
 -> Helmet security headers, strict CORS, cookie-parser, JSON body limit (preserves rawBody)
 -> Pino structured HTTP logger (redacted)
 -> Rate limiting (Redis atomic counters)
 -> Route matching (/api/v1)
 -> createAuthMiddleware + requireCsrf (on cookie-authenticated mutations)
 -> Request validation middleware
 -> Thin Controller (export function)
 -> Domain Service (export function) — RBAC, ownership, state transitions, UnitOfWork transaction
 -> Repository (export function) -> PostgreSQL
 -> Business mutation + outbox_events row committed atomically
 -> sendSuccess() JSON envelope
 -> Error middleware (isAppError / ZodError / Prisma mapper)
```

## Durable Event-Driven Flow (`apps/worker`)

PostgreSQL `outbox_events` is the durable event bus (NOT Node `EventEmitter`).

1. Domain service updates business tables and inserts an `outbox_events` row **in the same transaction**.
2. Worker leases due rows via `FOR UPDATE SKIP LOCKED` (`OutboxProcessor` + `runOutboxRelayCycle`).
3. Consumers deduplicate using `consumed_events` (`consumerName`, `eventId`).
4. Transient failures retry with exponential backoff + jitter; max retries move to `DLQ`.
5. Side effects (SMS/email via Mailpit/provider, auto-allocation, Google Sheets one-way mirror, in-app notifications, SLA breach sweep) run **after commit**.

## Tech Stack Baseline

- **Package manager / build:** `pnpm@9.15.9`, Turborepo, Node.js `>=22.0.0`, TypeScript `5.8.2`
- **Frontend:** React 19, Vite, React Router, RTK Query, Lucide icons, shared `@utkarsh/ui`
- **Backend:** Node.js, Express 4, TypeScript, Prisma (`@utkarsh/db`), Redis (`ioredis`), Pino logging
- **Testing & Lint:** Vitest (unit & integration), Playwright (E2E), Oxlint (`pnpm lint`)
- **Primary DB:** PostgreSQL 16 (canonical source of truth)
- **Cache / Rate limit:** Redis 7 (NOT a system of record)
