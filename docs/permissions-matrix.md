# Role-Based Access Control (RBAC) & Scope Matrix

Server-side authorization is enforced in `@utkarsh/domain` (`packages/domain/src/shared/rbac.ts`) and Express middleware (`requirePermission` in `apps/api/src/middleware/auth.ts`). Frontend route guards are UX only.

## Internal MFA Requirement

All roles inside `INTERNAL_ROLES` (`SUPER_ADMIN`, `ADMIN`, `TEAM_LEAD`, `STAFF`, `SUPPORT_AGENT`, `FINANCE_REVIEWER`, `AUDITOR`) MUST hold `mfaVerified = true` on their active session to access protected internal API routes (`assertInternalMfa`).

## Permissions Matrix

| Role | Scope | Core Permitted Actions | Explicitly Denied |
|---|---|---|---|
| `SUPER_ADMIN` | Global | Full governance, products, forms, feature flags, roles, integrations, audit, DPDP privacy, lender outcomes | Manually flipping `FAILED -> SUCCESS_VERIFIED` payment; exposing internal notes to customers |
| `ADMIN` | Regional / Ops | Lead management/import/assignment, all applications review/transitions, authorized lender handoff/outcome, staff management, allocation policy/run, support assignment/transitions, analytics/exports, DPDP privacy, audit read | Modifying system role table unless `role.manage` granted; enabling live payments without env credentials |
| `TEAM_LEAD` | Team / Region | Team/own leads, manual assign/reassign, scoped applications review & info requests, task oversight, assigned support tickets & internal notes, analytics read | System-wide config, role changes, payment reconciliation |
| `STAFF` | Assigned Cases Only | View assigned leads/applications only (`403` on unassigned leads/tickets), log call dispositions, follow-ups, tasks, reply to assigned support tickets + internal notes | Global lead/customer directory, CSV exports, staff creation, lender outcomes, payment edits |
| `SUPPORT_AGENT` | Support Queue | View support queue & scoped application context, reply to customers, write internal staff notes, escalate/transition tickets | Editing loan terms, viewing financial/payment reconciliations, creating/deactivating staff |
| `FINANCE_REVIEWER` | Payments & Audit Reports | Read all payment records, verify/reconcile discrepancies with audit evidence, view reports | Manually overriding `FAILED -> SUCCESS_VERIFIED`, editing immutable transaction amounts |
| `AUDITOR` | Read-Only Scoped | Read audit logs, redacted leads/applications/payments, operational reports | Any state mutation or write endpoint |
| `CUSTOMER` | Own Resources Only | Register/OTP login, draft/autosave/submit/withdraw own applications (`customer_id` check), open/reply/reopen own support tickets (internal notes excluded), view own verified receipts, manage own DPDP consents & privacy requests | Accessing other customer IDs (`403`), any `/staff/*` or `/admin/*` endpoint |

## Break-Glass Procedure

In an emergency where all `SUPER_ADMIN` TOTP devices are lost or locked out:
1. Operator authenticates to the infrastructure host / Kubernetes / secret-managed shell (audited host access).
2. Run controlled CLI recovery / bootstrap via `BOOTSTRAP_ADMIN_EMAIL` & rotated password in `@utkarsh/db` (`pnpm bootstrap:admin`), never committing default passwords.
3. All existing compromised admin sessions are revoked (`UPDATE sessions SET revoked_at = NOW(), revoke_reason = 'BREAK_GLASS_ROTATION'`), fresh TOTP is enrolled on first login, and the incident is logged in `audit_logs`.
