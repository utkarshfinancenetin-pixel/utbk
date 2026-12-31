# Utkarsh Finance — Agent Instructions

Before making any code, API, UI, DB, or documentation change in this repository, read the [`.agent/`](.agent/README.md) knowledge folder:

- [`.agent/README.md`](.agent/README.md) — Start here: quick rules & file map
- [`.agent/01-coding-rules.md`](.agent/01-coding-rules.md) — **NO `class` rule** (use `export function` factories), layer rules, error handling, compliance gates
- [`.agent/02-architecture.md`](.agent/02-architecture.md) — Monorepo modular monolith, request flow, outbox worker
- [`.agent/03-typography-and-design.md`](.agent/03-typography-and-design.md) — Fonts (`Inter`, `Manrope`), brand palette, spacing, print/PDF, accessibility
- [`.agent/04-api-format.md`](.agent/04-api-format.md) — `/api/v1` response/error envelopes, pagination, auth/CSRF, OpenAPI
- [`.agent/05-portals-and-routes.md`](.agent/05-portals-and-routes.md) — Public site + **3 portals (Customer, Staff, Admin)**, roles & routes
- [`.agent/06-ports-and-startup.md`](.agent/06-ports-and-startup.md) — All ports, Docker Compose, startup & verification commands
- [`.agent/07-plan-and-docs-index.md`](.agent/07-plan-and-docs-index.md) — Milestones (M0–M7), launch blockers, and full `docs/` guide

> Source of truth for existing engineering documentation lives in [`docs/`](docs/).
