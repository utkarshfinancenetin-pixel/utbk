# `.agent/` — Utkarsh Finance Agent Knowledge Base

Read this folder whenever running a prompt on **Utkarsh Finance** (`utkarsh-finance-monorepo`, https://www.utkarshfinance.net/, MSME Udyam Reg: `UDYAM-UP-53-0047690`).

## Non-Negotiable Quick Rules

1. **NO `class` declarations anywhere in `apps/` or `packages/`.** Always use `export function` factory functions (and matching `export type` / `export interface` declarations).
2. **Do not modify unrelated files or break existing public URLs, SEO, or print/PDF slip flows.**
3. **One modular monolith:** `apps/web` (React + Vite), `apps/api` (Express `/api/v1`), `apps/worker` (outbox relay), PostgreSQL (canonical DB), Redis (rate limits/cache only).
4. **3 authenticated portals + Public site:** Public, **Customer**, **Staff**, **Admin** (one React app, role-aware layouts/routes). No separate DSA/LSP portal.
5. **Typography & Brand:** `Inter` + `Manrope`, primary navy `#102D4D`, secondary blue `#104D78`, accent orange `#EF8125`, canvas `#F7F9FC`, 8px spacing grid.
6. **Compliance defaults stay OFF:** `FEATURE_SENSITIVE_DOCUMENTS=false`, `FEATURE_LENDER_HANDOFF=false`, `FEATURE_CUSTOMER_PAYMENT_COLLECTION=false`, `FEATURE_REAL_SMS=false`, `FEATURE_REAL_EMAIL=false`.
7. **Always verify with:** `pnpm typecheck`, `pnpm lint`, `pnpm test:unit` (and integration/E2E when DB/services are running).

## Folder Map

| File | Purpose |
|---|---|
| [`../PROJECT_MASTER_BLUEPRINT.md`](../PROJECT_MASTER_BLUEPRINT.md) | Single master blueprint: requirements, 3 portals, phases, optimizations, theme & all commands |
| [`01-coding-rules.md`](01-coding-rules.md) | `export function` rule, error handling, layer boundaries, security/privacy rules |
| [`02-architecture.md`](02-architecture.md) | Monorepo layout, packages, HTTP request flow, outbox worker flow |
| [`03-typography-and-design.md`](03-typography-and-design.md) | Fonts, colors, CSS tokens, spacing, motion, INR/IST formatting, print/PDF |
| [`04-api-format.md`](04-api-format.md) | API envelope, error JSON format, pagination, auth/CSRF, idempotency, OpenAPI |
| [`05-portals-and-routes.md`](05-portals-and-routes.md) | Public site + Customer, Staff, Admin portals, roles, complete route map |
| [`06-ports-and-startup.md`](06-ports-and-startup.md) | All local ports, Docker Compose services, env setup, startup & test commands |
| [`07-plan-and-docs-index.md`](07-plan-and-docs-index.md) | Milestones M0–M7, launch blockers, regulatory refs, full `docs/` directory guide |
