# 01 — Coding Rules

## 1. Functional Factories Only — NO `class`

This repository enforces **zero `class` declarations** across `apps/` and `packages/`.

- Write repositories, services, controllers, adapters, and processors as **`export function` factories** returning an object of methods/handlers.
- Pair with an `export type` / `export interface` of the same name when consumers annotate types.
- Keep private helpers as inner functions inside the factory instead of `private` class methods.
- Do **not** call `new` on internal factories (only on built-ins/external SDKs like `new Date()`, `new Map()`, `new AbortController()`, `new PrismaClient()`).

```ts
// Correct
export type HealthService = ReturnType<typeof HealthService>;

export function HealthService(config: ServerConfig, healthRepo: HealthRepository) {
  return {
    async checkLive() {
      return { status: 'ok' };
    },
  };
}
```

## 2. Error Handling — Factory Functions + Type Guards

Errors in `packages/contracts/src/errors/app-error.ts` are **interfaces + `export function` constructors**, NOT classes.

- Throw with function calls: `throw BadInputError('...')`, `throw ForbiddenError('...')`, `throw NotFoundError('...')`, `throw ConflictError('...')`, `throw InvalidTransitionError('...')`, etc.
- **No hardcoded status arrays or inline error strings in services:** Centralize status groups in `packages/contracts/src/states.ts` (e.g. `PROTECTED_DECISION_STATUSES`, `DECISION_ALLOWED_FROM_STATUSES`) and predefined domain errors in `packages/contracts/src/errors/app-error.ts` (e.g. `ApplicationErrors.notFound()`, `ApplicationErrors.decisionEndpointRequired()`), then import and throw them directly.
- Do **not** use `err instanceof AppError` or `err instanceof BadInputError`. Use the exported type guards:
  - `isAppError(err)`
  - `isBadInputError(err)`
- In tests (Vitest), assert errors with `expect.objectContaining({ name: 'ForbiddenError', code: 'FORBIDDEN' })` instead of `.toThrow(ForbiddenError)`.

## 3. Backend Layer Boundaries

- **Routes (`apps/api/src/routes/v1/`)**: Wiring, auth/RBAC middleware, validation middleware.
- **Controllers (`apps/api/src/controllers/`)**: Thin HTTP adapters — parse request, call one service method, call `sendSuccess(...)`. Never query Prisma/DB directly or call external vendors directly.
- **Services (`packages/domain/src/modules/`)**: Business rules, permission/ownership rechecks, state machine guards, unit-of-work transactions, outbox event creation. Framework-agnostic (no Express, no Prisma imports).
- **Repositories (`packages/db/src/repositories/`)**: Parameterized SQL / Prisma implementations, explicit ordering, bounded pagination.
- **Integrations (`packages/integrations/src/`)**: External provider adapters (SMS, Email, Meta, Storage, Payments, Google Sheets). Never make irreversible external calls inside a DB transaction.

## 4. Security, Money & Compliance Rules

- **Money:** Store in **integer minor units (paise)** or exact DB decimal — never floating point. Format INR only in UI.
- **Time:** Store **UTC** (`timestamptz`) in PostgreSQL; display in **`Asia/Kolkata` (IST)** by default.
- **Auth:** Never accept roles/permissions/statuses/amounts from client payloads. Never log OTPs, tokens, secrets, or raw provider payloads.
- **Frontend:** Never import DB clients, server code, or secrets (`VITE_*`) into `apps/web` or `packages/ui`.
- **Internal notes:** Strictly isolated — never return staff internal notes in customer APIs, SSE streams, SMS/email, or exports.
- **CSV exports:** Escape formula-injection prefixes (`=`, `+`, `-`, `@`).
- **Lead / Application honesty:** A lead is an enquiry, not an approved loan. A submitted form is not a credit decision. Never simulate approvals, disbursements, or receipts for real customers.
- **No intermediary fee gating:** Do not require payment to unlock form submission, tracking, withdrawal, or support.
