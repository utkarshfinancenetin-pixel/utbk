# 05 — Portals, Roles & Route Map

The platform runs **3 completely separate frontend apps** deployed on **separate domains** with **isolated cookies/sessions per domain**:

1. **`apps/web` — Public Website + Customer Portal** (`http://localhost:5173` / `https://www.utkarshfinance.net`) — Public pages, enquiries, Customer self-service applications, tracking, documents, verified payment records, notifications, support, consents & privacy.
2. **`apps/staff` — Standalone Staff Portal** (`http://localhost:5174` / `https://staff.utkarshfinance.net`) — Assigned leads, contact attempts/dispositions, notes, tasks/follow-ups, support queue, notifications, staff profile.
3. **`apps/admin` — Standalone Admin Portal** (`http://localhost:5175` / `https://admin.utkarshfinance.net`) — Central CRM oversight, leads & CSV imports, customers, applications review, documents, staff & roles/RBAC, allocations, tasks/SLA, payments reconciliation, support escalations, reports, audit logs, compliance gates & settings.

> All 3 origins are listed in `ALLOWED_ORIGINS` on `apps/api`. Each domain maintains its own isolated HttpOnly session cookie (no parent-domain `.utkarshfinance.net` cookie sharing).

> **No separate DSA/LSP portal** exists in this platform. Internal operations run through Admin and Staff roles only.
> **Frontend route guards are UX only.** Real authorization, ownership, and region scoping are enforced on the Express API server (`packages/domain`).

## Roles (RBAC)

- `SUPER_ADMIN` — Org settings, roles, critical integrations, governance, audit (MFA required)
- `ADMIN` / `OPERATIONS_MANAGER` — Regional/global ops, leads, apps, staff assignment, reports
- `TEAM_LEAD` — Team/region queue management, reviews, reassignment, escalation
- `STAFF` / `TELECALLER` — Only assigned leads/cases, notes, follow-ups, dispositions
- `SUPPORT_AGENT` — Designated support tickets, replies, escalations
- `FINANCE_REVIEWER` — Transaction reconciliation metadata & verified receipts (cannot override gateway result)
- `AUDITOR` / `READ_ONLY` — Scoped read-only data & audit
- `CUSTOMER` — Own profile, own applications, own tickets, consents, verified payments

Full matrix: [`docs/permissions-matrix.md`](../docs/permissions-matrix.md)

## Complete Frontend Route Map

### Public Site & Auth
```text
/                         Home (existing public site)
/about                    About
/loans  /loans/:slug      Loan products & details
/apply  /contact          Public enquiry / contact forms
/help  /grievance         Help & public grievance channel
/privacy  /terms          Privacy policy & terms
/lender-disclosures       Authorized lender disclosures
/auth/login               Sign in (OTP / password)
/auth/register            Customer signup
/auth/verify              Contact verification
/auth/recover             Password recovery
```

### Portal 1 — Customer (`/customer/*`)
```text
/customer/dashboard
/customer/applications
/customer/applications/new
/customer/applications/:id/edit/:step
/customer/applications/:id/summary
/customer/applications/:id/track
/customer/documents
/customer/payments
/customer/notifications
/customer/support
/customer/support/:ticketId
/customer/profile
/customer/privacy
```

### Portal 2 — Staff (`/staff/*`)
```text
/staff/dashboard
/staff/leads
/staff/leads/:id
/staff/applications/:id
/staff/tasks
/staff/follow-ups
/staff/support
/staff/support/:ticketId
/staff/notifications
/staff/profile
```

### Portal 3 — Admin (`/admin/*`)
```text
/admin/dashboard
/admin/leads                /admin/leads/:id
/admin/customers            /admin/customers/:id
/admin/applications         /admin/applications/:id
/admin/documents
/admin/staff                /admin/staff/:id
/admin/roles
/admin/allocations
/admin/tasks
/admin/payments
/admin/support              /admin/support/:ticketId
/admin/notifications
/admin/reports
/admin/settings/products
/admin/settings/forms
/admin/settings/locations
/admin/settings/communications
/admin/settings/integrations
/admin/settings/security
/admin/settings/audit
/admin/settings/consents
/admin/settings/compliance
```
