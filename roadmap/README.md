# Utkarsh Finance — Portal-Wise Roadmap, Covered vs Pending & Ideas

This folder tracks **every portal separately** — what is **already covered**, what is **pending**, and **future ideas & optimizations** for each portal.

## Portal Folders

| Folder | App / Port | Production Domain | Status Summary |
|---|---|---|---|
| [`customer-web-portal/`](customer-web-portal/README.md) | `apps/web` (`5173`) | `www.utkarshfinance.net` | Public site, OTP/password login, multi-step wizard, support, privacy, print slip **done**. Live SMS/Email, i18n, real S3 docs pending. |
| [`staff-portal/`](staff-portal/README.md) | `apps/staff` (`5174`) | `staff.utkarshfinance.net` | Standalone app, MFA login, dashboard, leads, tasks, support queue **done**. Staff application review view, availability toggle, SSE alerts pending. |
| [`admin-portal/`](admin-portal/README.md) | `apps/admin` (`5175`) | `admin.utkarshfinance.net` | Standalone app, MFA login, Recharts dashboard, CRM, roles/RBAC, tasks/SLA, allocations, 9 settings tabs **done**. Bulk actions, DLQ monitor, async exports pending. |

## Platform-Wide Completed Foundations

- **Functional Architecture (NO `class`):** All 64 classes converted to `export function` factories + `isAppError` / `isBadInputError` type guards.
- **3 Separate Portal Domains:** Isolated Vite apps, separate `dist/` bundles, separate `HttpOnly` session cookies per domain.
- **Full-Screen Distinct Login UIs:** Shared `AuthLayout` + `LoginPage` with `customer` | `staff` | `admin` variants + Framer Motion transitions.
- **UI Libraries:** `framer-motion` (page/hero/KPI transitions, respects reduced motion) + `recharts` (interactive Admin dashboard charts).
- **Database & Scale:** Migrations `0001`–`0008` applied (role-wise `users`, `roles.permissions[]`, `locations`, `system_config`, `entity_events`, `background_jobs`, 18 PG/Prisma enums, `pg_trgm` GIN indexes, `mv_admin_dashboard_kpis` materialized view).
- **Verification Baseline:** `pnpm lint` (0 warnings/0 errors), `pnpm test:unit` (13/13), `pnpm typecheck` (16/16), all 3 portal Vite builds passing.

## Related Master Docs

- [`PHASES-AND-GAPS.md`](PHASES-AND-GAPS.md) — **Full phase plan (`Phase 0–9`), Unified Messaging Service (`Email + WhatsApp + SMS`), honest "Not Working Yet" audit & ideas backlog**
- [`../PROJECT_MASTER_BLUEPRINT.md`](../PROJECT_MASTER_BLUEPRINT.md) — Commands, theme, ports, API format & phases
- [`../docs/schema-optimization-blueprint.md`](../docs/schema-optimization-blueprint.md) — `68 → ~26–31` table consolidation blueprint
- [`../.agent/README.md`](../.agent/README.md) — Coding & architecture rules for agents
