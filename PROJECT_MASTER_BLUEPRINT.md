# Utkarsh Finance — Master Blueprint (Requirements, 3 Portals, Phases, Optimizations, Theme & Commands)

> **Single master reference** for **Utkarsh Finance** (`utkarsh-finance-monorepo`, https://www.utkarshfinance.net/, MSME Udyam Reg: `UDYAM-UP-53-0047690`).
> Last updated after: **NO-`class` functional refactor (64 classes → `export function`)**, **Admin Portal completion**, and **3-Portal standalone domain split (`apps/web`, `apps/staff`, `apps/admin`)**.

---

## 1. Platform Overview & Core Requirements

- **Business Scope:** Loan enquiry, unified multi-step application, lead CRM, automatic staff allocation, task/follow-up ops, customer support/grievance ticketing, DPDP consent/privacy management, restricted lender handoff/outcomes, conditional payment/receipt records, analytics, and immutable audit logging.
- **Architecture:** Modular monolith backend (`apps/api` + `apps/worker` + PostgreSQL 16 + Redis 7) serving **3 completely separate frontend apps** on **3 separate domains** with **isolated HttpOnly session cookies** (no cross-domain cookie sharing).
- **Mandatory Coding Rule:** **Zero `class` declarations** in `apps/` and `packages/`. Everything uses `export function` factory functions + matching `export type`/`export interface` + error type guards (`isAppError`, `isBadInputError`).
- **Financial & Compliance Honesty:**
  - A lead is an enquiry, **not** an approved loan. A submitted form is **not** a credit decision.
  - Money stored in **integer minor units (paise)**; INR (`en-IN`) formatted in UI only.
  - Time stored in **UTC (`timestamptz`)**; displayed in **`Asia/Kolkata` (IST)**.
  - **No intermediary fee gating** for form submission, tracking, withdrawal, or support.
  - Internal staff notes are **strictly isolated** from customer APIs, SSE streams, emails/SMS, and exports.
  - Restricted production flags remain **`false`** until legal/lender sign-off.

---

## 2. All 3 Portals — Domains, Ports, Status & What's Remaining

### Overview Table

| Portal App | Package | Local URL / Port | Production Domain | Cookie / Auth | Build Status |
|---|---|---|---|---|---|
| **Public + Customer** | `apps/web` (`@utkarsh/web`) | `http://localhost:5173` | `www.utkarshfinance.net` | Isolated HttpOnly cookie (OTP / password) | Built & Verified |
| **Staff Operations** | `apps/staff` (`@utkarsh/staff`) | `http://localhost:5174` | `staff.utkarshfinance.net` | Isolated HttpOnly cookie (password + MFA required) | Built & Verified |
| **Admin & Compliance** | `apps/admin` (`@utkarsh/admin`) | `http://localhost:5175` | `admin.utkarshfinance.net` | Isolated HttpOnly cookie (password + MFA required) | Built & Verified |
| **Backend REST API** | `apps/api` (`@utkarsh/api`) | `http://localhost:4000/api/v1` | `api.utkarshfinance.net` | `ALLOWED_ORIGINS` covers all 3 origins | Typechecked & Verified |
| **Outbox Worker** | `apps/worker` (`@utkarsh/worker`) | Background process | Container / worker dyno | PostgreSQL `SKIP LOCKED` | Typechecked & Verified |

---

### Portal 1: Public Website + Customer Portal (`apps/web` — Port `5173`)

**What's Done:**
- Preserved public routes: `/`, `/about-us`, `/loans`, `/loans/:loanType`, `/online-loan-apply`, `/apply`, `/thank-you`, `/lender-disclosures`, SEO redirects (`/contact`, `/help`, `/grievance`, `/privacy`, `/terms`).
- Auth routes: `/auth/login` (OTP + password), `/auth/register`, `/auth/verify`, `/auth/recover`.
- Customer routes:
  - `/customer/dashboard`, `/customer/applications`, `/customer/applications/new`
  - `/customer/applications/:id/edit/:step` (versioned autosave + optimistic lock `409`), `/summary`, `/track`
  - `/customer/documents` (feature-gated safe view), `/customer/payments` (verified records + `PrintableDocumentSlip`)
  - `/customer/support`, `/customer/support/:ticketId` (create, reply, reopen)
  - `/customer/profile`, `/customer/privacy` (consents, revoke, DPDP privacy requests), `/customer/notifications`
- Staff & Admin routes **removed** from `apps/web` bundle.

**What's Remaining (Portal 1):**
- Connect live **DLT-registered SMS OTP** & **verified email** (currently sandbox/Mailpit).
- Add **Hindi / regional language i18n** toggle (English default currently).
- Add dedicated **Help / Grievance standalone page** (currently redirects to `/contact-us`).
- Complete **real S3-compatible India-region document upload** (only once `FEATURE_SENSITIVE_DOCUMENTS=true` is legally approved).
- Replace/align legacy public marketing copy (`"RBI Registered Financial Institution"`, counters) once owner confirms exact legal role.

---

### Portal 2: Staff Operations Portal (`apps/staff` — Port `5174`)

**What's Done:**
- Standalone Vite app with `noindex, nofollow`, own `dist/` bundle, and post-login redirect to `/staff/dashboard`.
- Auth routes: `/auth/login`, `/auth/recover`, `/auth/accept-invite` (with mandatory TOTP MFA setup/verification).
- Staff routes:
  - `/staff/dashboard` (daily KPIs, assigned leads, due follow-ups, active tasks)
  - `/staff/leads`, `/staff/leads/:id`, `/staff/follow-ups` (masked contact, contact attempts, dispositions, notes)
  - `/staff/tasks` (create/update tasks, status tracking)
  - `/staff/support`, `/staff/support/:ticketId` (customer replies + isolated internal notes)
  - `/staff/notifications`, `/staff/profile`

**What's Remaining (Portal 2):**
- Add **assigned Application Read/Assistance view** (`/staff/applications/:id`) for staff to request missing info & escalate cases directly from the Staff Portal.
- Add **Staff Availability Toggle** (AVAILABLE / BUSY / OFFLINE / ON_LEAVE) & daily quota progress bar directly on `/staff/dashboard`.
- Add **dedicated Follow-ups Calendar/Schedule view** (currently shares `StaffLeadsPage`).
- Add **real-time SSE auto-refresh** toast/badge for newly allocated leads (`GET /api/v1/events/stream`).

---

### Portal 3: Admin & Compliance Portal (`apps/admin` — Port `5175`)

**What's Done:**
- Standalone Vite app with `noindex, nofollow`, own `dist/` bundle, and post-login redirect to `/admin/dashboard`.
- Auth routes: `/auth/login`, `/auth/recover`, `/auth/accept-invite` (MFA enforced).
- Admin routes (all wired to real `/api/v1` endpoints):
  - `/admin/dashboard` — Executive KPIs, date/state/product filters, funnel & state/product breakdowns.
  - `/admin/leads`, `/admin/leads/:id` — CRM table, manual create, CSV import, close lead.
  - `/admin/customers`, `/admin/customers/:id` — Customer directory & profile history.
  - `/admin/applications`, `/admin/applications/:id` — Review workspace, internal notes, transitions, info requests, lender outcomes.
  - `/admin/documents` — Document review queue (feature-gated).
  - `/admin/staff`, `/admin/staff/:id` — Invite, edit, availability, deactivate.
  - `/admin/roles` — **KPI strip, Inspect Permissions modal, Create Custom Role, Edit Role with grouped permission matrix.**
  - `/admin/allocations` — Policy config, queue preview, manual assign/reassign, idempotent batch run.
  - `/admin/tasks` — **KPI strip, search, status filter, overdue highlight, server-side pagination.**
  - `/admin/payments` — Payment records & reconciliation (customer collection disabled by default).
  - `/admin/support`, `/admin/support/:ticketId` — Admin ticket queue, SLA sweep, internal notes, escalations.
  - `/admin/reports` — Analytics & formula-safe CSV exports.
  - `/admin/notifications` — Admin notification inbox.
  - **9 unified Settings tabs** (shared `ADMIN_SETTINGS_LINKS` tab bar across all):
    - `/admin/settings/products` (catalog + add product)
    - `/admin/settings/forms` (**dedicated dynamic form version publish modal**)
    - `/admin/settings/locations` (serviceable states/UTs grid)
    - `/admin/settings/integrations` (external adapter toggles)
    - `/admin/settings/security` (feature flags)
    - `/admin/settings/compliance` (**dedicated RBI/DPDP release gates checklist**)
    - `/admin/settings/communications` (templates & delivery logs)
    - `/admin/settings/consents` (DPDP privacy requests queue)
    - `/admin/settings/audit` (immutable read-only audit ledger)

**What's Remaining (Portal 3):**
- Add **async large-export background job** download UI + progress polling for `report_exports`.
- Add **Outbox / DLQ Operational Monitor** card in Admin Settings/Security (pending age, failed count, DLQ replay button).
- Add **Bulk Lead Actions** (bulk assign / bulk close with dry-run preview modal) on `/admin/leads`.
- Add **Staff Schedule / Holiday Calendar editor** & **Allocation Fairness trend chart**.
- Add **edit/toggle controls for serviceable districts/cities/pincodes** inside `/admin/settings/locations` (currently read-only states grid).

---

## 3. Phases Plan — Completed vs Remaining

| Phase | Scope | Status |
|---|---|---|
| **M0 — Audit & Architecture** | Repo audit, ERD, architecture, migration plan | **Done** |
| **M1 — Monorepo & Foundation** | pnpm + Turborepo, Docker Compose, contracts, config, CI | **Done** |
| **M2 — DB, Auth, Outbox & Leads** | PostgreSQL schema, OTP/MFA/CSRF auth, RBAC, audit, outbox worker, Meta webhook, CSV import | **Done** |
| **M3 — Staff & Allocation Engine** | Staff invite/scopes, `SKIP LOCKED` atomic allocator (40-lead test), tasks, notifications | **Done** |
| **M4 — Customer Journey & Case Review** | Product catalog, versioned wizard, autosave + optimistic lock, admin review | **Done** |
| **M5 — Support, Comms & Privacy** | Support tickets (internal-note isolation), SLA sweep, Mailpit templates, DPDP consents | **Done** |
| **M6 — Payments, Reports & Print/PDF** | Conditional payments (disabled by default), verified receipt slip, lender outcomes, reports | **Done** |
| **M7 — Hardening & E2E** | Rate limit/IDOR tests, Playwright desktop+mobile E2E, backup/restore drill, runbooks | **Done** |
| **M8 — Refactor & 3-Portal Split** | 64 classes → `export function`, `.agent/` docs, Admin Roles/Tasks/Forms/Compliance upgrades, **3 standalone apps (`web`, `staff`, `admin`)** | **Done** |
| **Phase 9 — Production Polish & Shared Package** | Extract shared portal UI from `apps/web/src/` into `packages/portal-shared`, add `/staff/applications/:id`, Outbox DLQ UI, bulk lead actions, i18n (Hindi), bundle splitting | **Pending** |
| **Phase 10 — Live Launch & Compliance Go-Live** | Legal role sign-off, lender agreements/KFS, Meta/DLT SMS/Email DNS credentials, India-region hosting, staging UAT, production DNS for 3 domains (`www`, `staff`, `admin`) | **Blocked on owner/vendor credentials** |

---

## 4. Optimization Opportunities (Per Portal & Platform)

### Code & Bundle Optimization (High Impact)
1. **Extract `packages/portal-shared`:** Right now `apps/staff` and `apps/admin` import shared React components/store/API slice from `../../web/src/...`. Moving `api/`, `app/`, `constants/`, `errors/`, `layouts/`, `features/auth/`, `features/notifications/` into `packages/portal-shared` eliminates cross-app relative imports completely.
2. **Fix Vite >500 kB chunk warning (`apps/web`):** `apps/web/dist/assets/index-*.js` is ~747 kB (gzip 223 kB). Split vendor chunks (`react`, `redux`, `lucide-react`, `zod`) via `build.rolldownOptions.output.codeSplitting` and lazy-load heavy public pages (`Home`, `LoanDetails`, `ApplyLoan`).
3. **Tree-shake `react-icons` & image assets:** Compress `hero-loan-*.png` (382 kB) and `about-trust-*.png` (672 kB) to **WebP/AVIF** — cuts LCP image weight by ~60–70%.

### Web + Customer Portal (`apps/web`)
- Add `Cache-Control: immutable` for hashed Vite assets and `no-store` for `/customer/*` API calls.
- Persist wizard draft **step metadata** cleanly with retry banner for flaky mobile networks.
- Add **skeleton loaders** on public catalog and **inline field error scrolling** on multi-step submit.

### Staff Portal (`apps/staff`)
- Add **keyboard shortcuts** for power users (next lead, log call disposition, quick task).
- Add **SSE reconnect with backoff + polling fallback** for live lead allocation alerts.
- Debounce search inputs (`300ms`) and virtualize long lead queues if >100 rows.

### Admin Portal (`apps/admin`)
- Replace in-memory table filtering on `/admin/tasks` with **server-side search & priority query params**.
- Add **saved filter presets** (e.g. "Overdue High-Priority", "Unassigned Gujarat Leads") in URL search params so links are shareable.
- Add **chart virtualization / lightweight SVG charts** for funnel & allocation fairness metrics.

### API, DB & Worker (`apps/api`, `packages/db`, `apps/worker`)
- Add **composite indexes** verified with `EXPLAIN ANALYZE` on high-growth tables (`leads`, `applications`, `tasks`, `support_tickets`, `outbox_events`).
- Move large **CSV report exports** strictly to `apps/worker` async jobs with signed download URLs.
- Add **circuit breakers & per-provider timeouts** on Meta Graph, SMS, and Google Sheets adapters.
- Add **Prometheus / OpenTelemetry metrics** endpoint (`/metrics`, internal-only) for outbox lag, DLQ count, DB pool, and p95 latency.

---

## 5. Theme & Design System Reference

Source of truth: `packages/ui/src/tokens.css`, `apps/web/src/index.css`, `apps/web/index.html`.

### Typography
- **Body / UI:** `Inter` (`400`, `500`, `600`, `700`)
- **Headings / Display:** `Manrope` (`600`, `700`, `800`)
- **Font stack:** `'Inter', 'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`
- **Tabular numbers:** `.uf-tabular` (`font-variant-numeric: tabular-nums`) for amounts, IDs, timestamps, KPIs.
- **Base body:** `15px`, `line-height: 1.55`.

### Color Palette
| Token | Hex | Role |
|---|---|---|
| `--uf-navy` | `#102D4D` | Primary brand, sidebar, headings |
| `--uf-navy-deep` | `#0B2038` | Deep contrast / hover |
| `--uf-blue` | `#104D78` | Secondary banking blue, links |
| `--uf-blue-tint` | `#EBF2F8` | Light info/highlight bg |
| `--uf-orange` | `#EF8125` | Primary accent / CTA |
| `--uf-orange-hover` | `#D86E16` | Accent hover |
| `--uf-canvas` | `#F7F9FC` | Portal background |
| `--uf-surface` | `#FFFFFF` | Cards, panels, tables |
| `--uf-ink` | `#182C3D` | Primary text |
| `--uf-muted` | `#52677B` | Secondary text |
| `--uf-border` | `#D9E3EB` | Default border |
| Success / Warn / Error | `#065F46` / `#92400E` / `#991B1B` | Semantic badges (always paired with text) |

### Layout & Accessibility
- **Spacing grid:** 8px rhythm (`4 / 8 / 16 / 24 / 32 / 48px`)
- **Radii:** `6px` (`sm`), `8px` (`md`), `12px` (`lg`)
- **Sidebar:** `264px` sticky navy (collapses to `76px`); mobile drawer `<991px`
- **Motion:** `180ms cubic-bezier(0.2, 0.8, 0.2, 1)` + full `prefers-reduced-motion: reduce` support
- **Print/PDF:** Always reuse `PrintableDocumentSlip` from `@utkarsh/ui` (label acknowledgements clearly — never as sanction letters)

---

## 6. All Ports & Environment Flags

| Service | Local Port | Env Var |
|---|---|---|
| Web + Customer Portal (`apps/web`) | `5173` | `WEB_PORT` |
| Staff Portal (`apps/staff`) | `5174` | `STAFF_PORT` |
| Admin Portal (`apps/admin`) | `5175` | `ADMIN_PORT` |
| API Server (`apps/api`) | `4000` | `APP_PORT` |
| PostgreSQL 16 (Docker) | `55432` | `PG_PORT` |
| Redis 7 (Docker) | `56379` | `REDIS_PORT` |
| Mailpit SMTP (Docker) | `11025` | `MAILPIT_SMTP_PORT` |
| Mailpit Web UI (Docker) | `18025` | `MAILPIT_UI_PORT` |

**Compliance Feature Flags (`.env` — keep `false` until approved):**
```env
FEATURE_SENSITIVE_DOCUMENTS=false
FEATURE_LENDER_HANDOFF=false
FEATURE_CUSTOMER_PAYMENT_COLLECTION=false
FEATURE_REAL_SMS=false
FEATURE_REAL_EMAIL=false
FEATURE_SSE_STREAM=true
```

---

## 7. Master Command Cheat Sheet

### Infrastructure & Setup
```bash
corepack pnpm infra:up          # Start Docker PostgreSQL (55432), Redis (56379), Mailpit (11025/18025)
corepack pnpm infra:down        # Stop Docker containers
corepack pnpm install           # Install/link all 13 workspace packages
cp .env.example .env            # Create local env file (first time)
```

### Database & Admin Bootstrap
```bash
corepack pnpm db:generate       # Generate Prisma client
corepack pnpm db:migrate        # Apply SQL migrations
corepack pnpm db:seed           # Load synthetic dev data (40 leads, 4 staff)
corepack pnpm db:studio         # Open Prisma Studio UI

# Create initial Super Admin (explicit credentials; never hardcoded defaults)
BOOTSTRAP_ADMIN_EMAIL=admin@utkarshfinance.test \
BOOTSTRAP_ADMIN_PASSWORD='StrongPassword!2026' \
corepack pnpm bootstrap:admin
```

### Run Dev Servers
```bash
corepack pnpm dev               # Full stack: Web (5173) + Staff (5174) + Admin (5175) + API (4000) + Worker
corepack pnpm dev:web           # Public + Customer Portal only (5173)
corepack pnpm dev:staff         # Staff Portal only (5174)
corepack pnpm dev:admin         # Admin Portal only (5175)
corepack pnpm dev:api           # API Server only (4000)
corepack pnpm dev:worker        # Outbox Worker only
corepack pnpm dev:services      # All services in parallel via Turborepo
```

### Build, Typecheck, Lint & Test
```bash
corepack pnpm build             # Build all packages & apps
corepack pnpm --filter @utkarsh/web --filter @utkarsh/staff --filter @utkarsh/admin build
corepack pnpm typecheck         # Strict TypeScript check across monorepo
corepack pnpm lint              # Oxlint static check (apps + packages)
corepack pnpm test:unit         # Unit tests (contracts, domain, integrations, web)
corepack pnpm test:integration  # Integration tests (api + worker; requires DB/Redis)
corepack pnpm test              # Full test suite via Turborepo
corepack pnpm test:e2e          # Playwright desktop + mobile E2E tests
./scripts/maintenance/backup-restore-drill.sh   # PostgreSQL backup/restore drill
```

---

## 8. API Format Quick Reference

- **Base URL:** `http://localhost:4000/api/v1` | **Live OpenAPI:** `GET /api/v1/openapi.json` | **Spec:** `docs/api/openapi.yaml`
- **Success envelope:** `{ success: true, data, meta: { requestId, timestamp, pagination? } }`
- **Error envelope:** `{ success: false, error: { code, message, fieldErrors? }, meta: { requestId, timestamp } }`
- **Auth & CSRF:** Isolated `HttpOnly`/`SameSite` cookies per portal origin (`ALLOWED_ORIGINS` includes `5173`, `5174`, `5175`) + `requireCsrf` on cookie-authenticated mutations.

---

## 9. Related Docs Index

- [`.agent/README.md`](.agent/README.md) — Agent rules & quick map (read on every prompt)
- [`docs/architecture.md`](docs/architecture.md) — System architecture
- [`docs/erd.md`](docs/erd.md) — Current PostgreSQL ERD (68 models)
- [`docs/schema-optimization-blueprint.md`](docs/schema-optimization-blueprint.md) — **Production schema optimization blueprint (`68 → ~26–31` tables, role-wise `users`, indexes, zero-downtime migration)**
- [`docs/api/openapi.yaml`](docs/api/openapi.yaml) — OpenAPI 3.1 spec
- [`docs/workflow-state-machines.md`](docs/workflow-state-machines.md) — Lead / Application / Ticket / Payment state machines
- [`docs/event-catalog.md`](docs/event-catalog.md) — Outbox events & consumers
- [`docs/permissions-matrix.md`](docs/permissions-matrix.md) — RBAC permissions matrix
- [`docs/provider-setup.md`](docs/provider-setup.md) — Meta / SMS / Email / Storage / Payment setup
- [`docs/security-and-compliance.md`](docs/security-and-compliance.md) — DPDP Rules 2025 & RBI Digital Lending Directions 2025 safeguards
- [`docs/operations-runbook.md`](docs/operations-runbook.md) — Monitoring, alerts, backups & rollback
- [`docs/implementation-checklist.md`](docs/implementation-checklist.md) — Detailed M0–M7 checklist & launch blockers
