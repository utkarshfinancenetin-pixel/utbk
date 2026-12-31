# Admin & Compliance Portal (`apps/admin` — Port `5175`)

**Domain:** `https://admin.utkarshfinance.net`  
**Local:** `http://localhost:5175`  
**Auth:** Isolated cookie session (`Work Email + Password + Mandatory TOTP MFA` only — no Customer OTP or public signup)  
**Login UI:** Full-screen obsidian zero-trust hero (`variant="admin"`) + `noindex, nofollow`

---

## ✅ Already Covered (Done)

- **Standalone App & Domain Separation:** Own `package.json`, `vite.config.js`, `dist/` bundle, port `5175`, and post-login redirect to `/admin/dashboard`.
- **Executive Dashboard (`/admin/dashboard`):** Live KPIs, date/state/product filters, **interactive `recharts` visualizations** (Leads by State, Loan-Type Distribution, Lead Conversion Funnel), recent apps & tasks tables, smooth `framer-motion` animations.
- **Leads CRM:** `/admin/leads`, `/admin/leads/:id` (filters, manual create, CSV import, close lead).
- **Customers Directory:** `/admin/customers`, `/admin/customers/:id` (profile, linked leads, application history, consents).
- **Applications Review:** `/admin/applications`, `/admin/applications/:id` (transitions, internal notes, info requests, lender handoff & evidence-backed lender outcomes).
- **Documents Review:** `/admin/documents` (feature-gated review queue).
- **Staff & Teams:** `/admin/staff`, `/admin/staff/:id` (invite, edit, availability, deactivate).
- **Roles & RBAC Matrix:** `/admin/roles` (KPI strip, Inspect Permissions modal, Create Custom Role, Edit Role with searchable grouped permission matrix from `@utkarsh/contracts`).
- **Allocation Engine:** `/admin/allocations` (policy editor, queue preview, manual assign/reassign, idempotent batch run).
- **Tasks & SLA Oversight:** `/admin/tasks` (KPI strip, search, status filter, overdue highlight, server-side pagination).
- **Payments & Reconciliation:** `/admin/payments` (audit-safe reconciliation; customer collection disabled by default).
- **Support & Grievances:** `/admin/support`, `/admin/support/:ticketId` (SLA sweep, assignment, escalation, isolated internal notes).
- **Reports & Exports:** `/admin/reports` (analytics & formula-injection-safe CSV exports).
- **9 Unified Settings Tabs** (shared tab bar across all):
  - `/admin/settings/products` (catalog + create product)
  - `/admin/settings/forms` (dedicated dynamic form version publish modal)
  - `/admin/settings/locations` (serviceable states/UTs grid)
  - `/admin/settings/integrations` (external adapter toggles)
  - `/admin/settings/security` (environment feature flags)
  - `/admin/settings/compliance` (RBI Digital Lending Directions 2025 & DPDP release gates checklist)
  - `/admin/settings/communications` (templates & delivery logs)
  - `/admin/settings/consents` (DPDP privacy requests queue)
  - `/admin/settings/audit` (immutable read-only audit ledger)
- **Notifications:** `/admin/notifications` (in-app inbox).

---

## ⏳ Pending (To Build / Connect)

- [ ] **Outbox & DLQ Operational Monitor:** UI panel showing `pendingCount`, `failedCount`, `dlqCount`, oldest event age, and safe 1-click DLQ replay button.
- [ ] **Bulk Lead Actions:** Bulk assign / bulk close on `/admin/leads` with dry-run preview modal, batch limit, and audit reason.
- [ ] **Async Large Export Jobs UI:** Poll `background_jobs` (`REPORT_EXPORT`) with progress status and signed expiring download link.
- [ ] **Location Hierarchy CRUD:** Enable/pause individual districts, cities, and pincodes inside `/admin/settings/locations` (currently states grid is read-only).
- [ ] **Staff Schedule & Holiday Calendar Editor:** UI to manage `business_calendar` holidays, shifts, and approved leave windows.
- [ ] **Server-Side Task Filters:** Move `/admin/tasks` search & priority filtering from client-side to API query params.

---

## 💡 Ideas & Future Enhancements

- **Dashboard Materialized View Wiring:** Read `/admin/dashboard` KPIs directly from `mv_admin_dashboard_kpis` (already created in `0008_generic_scalable_schema.sql`) with scheduled worker refresh (`REFRESH MATERIALIZED VIEW CONCURRENTLY`).
- **Allocation Fairness & Workload Charts (`recharts`):** Daily bar chart comparing each staff member's quota vs assigned vs contacted leads + missed SLA alerts.
- **Saved Filter Views in URL:** Shareable URLs for presets like *"Unassigned Gujarat Leads"*, *"Overdue High-Priority Tasks"*, *"Pending Lender Outcomes"*.
- **Command Palette (`Cmd+K`):** Quick jump to any lead ref (`UTK-LD-...`), application ref (`UTK-APP-...`), customer, or settings tab.
- **Webhook Replay & Health Panel:** Live status for Meta Lead Ads (`lastSyncAt`, token expiry warning, failed webhook replay).
- **Schema Contract Cleanup:** Switch repository reads to the consolidated `users`, `roles`, `locations`, `system_config`, `entity_events`, and `background_jobs` tables, then drop redundant legacy tables.
- **Shared UI Package (`packages/portal-shared`):** Extract shared portal React code from `apps/web/src/` so `apps/staff` and `apps/admin` have zero cross-app relative imports.
- **Radix / `shadcn/ui` Primitive Upgrade:** Progressively replace custom modals/dropdowns/tabs with accessible Radix primitives for enterprise polish.
