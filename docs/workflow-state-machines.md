# Workflow State Machines & Concurrency Invariants

All transitions are validated deterministically inside `@utkarsh/domain` (`packages/domain/src/shared/state-machines.ts`) backed by transition maps in `@utkarsh/contracts` (`packages/contracts/src/states.ts`). Invalid transitions raise HTTP `422` (`InvalidTransitionError`), and stale optimistic versions raise HTTP `409` (`ConflictError`).

## 1. Lead CRM State Machine

```text
NEW -> QUEUED -> ASSIGNED -> CONTACT_ATTEMPTED -> CONTACTED
CONTACTED -> INTERESTED -> APPLICATION_STARTED -> CONVERTED
CONTACTED -> FOLLOW_UP_SCHEDULED -> CONTACTED
NEW / QUEUED / ASSIGNED / CONTACTED -> DUPLICATE_REVIEW | CLOSED_NOT_INTERESTED | UNREACHABLE | WITHDRAWN
```

- Assignment history (`lead_assignments` with partial unique index `uq_lead_assignments_active`), contact attempts (`lead_contact_attempts`), and status history (`lead_status_history`) are modeled in normalized separate tables.
- Marketing/contact withdrawal (`WITHDRAWN`) or `consent_opt_out = true` prevents auto-allocation or promotional outreach.

## 2. Customer Application Lifecycle

```text
DRAFT -> SUBMITTED -> INTAKE_REVIEW -> DOCUMENTS_REQUIRED -> INTAKE_REVIEW
INTAKE_REVIEW -> READY_FOR_AUTHORIZED_LENDER -> SENT_TO_LENDER
SENT_TO_LENDER -> UNDER_LENDER_REVIEW -> LENDER_DECISION_RECORDED
LENDER_DECISION_RECORDED -> LENDER_CONFIRMED_APPROVED | LENDER_CONFIRMED_DECLINED | LENDER_CONFIRMED_OTHER
Any non-terminal state -> WITHDRAWN | CLOSED
```

- Customer-facing display labels (`getCustomerApplicationStatusInfo`) translate internal codes cleanly and state who owns the next action (`CUSTOMER`, `STAFF`, `ADMIN`, `LENDER`, or `NONE`).
- **Compliance Guard:** Generic stage transitions (`/admin/applications/:id/transitions`) explicitly reject jumping to `LENDER_*` or `SENT_TO_LENDER`. Only feature-gated handoff (`POST /admin/applications/:id/lender-handoff`) and evidence-backed lender outcome (`POST /admin/applications/:id/lender-outcomes`) can record lender decisions.
- Submission never charges a fee and never marks a form 100% approved.

## 3. Document Verification State Machine

```text
NOT_REQUESTED -> REQUESTED -> UPLOAD_PENDING -> QUARANTINED -> AVAILABLE_FOR_REVIEW -> VERIFIED | REJECTED | REPLACEMENT_REQUIRED -> EXPIRED | DELETED
Default safe state: LENDER_MANAGED (when FEATURE_SENSITIVE_DOCUMENTS=false)
```

## 4. Support Ticket & SLA Lifecycle

```text
OPEN -> ASSIGNED -> IN_PROGRESS <-> WAITING_FOR_CUSTOMER
Any active -> ESCALATED -> IN_PROGRESS | RESOLVED | CLOSED
RESOLVED -> REOPENED | CLOSED
```

- Moving to `WAITING_FOR_CUSTOMER` sets `sla_paused_at`; resuming shifts `sla_due_at` forward by the paused duration.
- Worker periodic SLA sweep flags active past-due tickets (`sla_breached = true`) with immutable audit entries.
- `INTERNAL_NOTE` messages are strictly excluded from customer queries and notification events.

## 5. Conditional Payment & Receipt State Machine

```text
INITIATED -> PENDING -> SUCCESS_VERIFIED | FAILED | CANCELLED | RECONCILIATION_REQUIRED
RECONCILIATION_REQUIRED -> SUCCESS_VERIFIED | FAILED | REFUNDED | CANCELLED
SUCCESS_VERIFIED -> REFUND_PENDING | DISPUTED | RECONCILIATION_REQUIRED -> REFUNDED
FAILED -> INITIATED | RECONCILIATION_REQUIRED
```

- `FAILED -> SUCCESS_VERIFIED` is explicitly forbidden in `reconcilePayment` and `PAYMENT_TRANSITIONS`.
- Verified receipts (`UTK-RCP-YYYY-NNNNNN`) are created atomically only when a signed gateway webhook confirms `SUCCESS_VERIFIED` with exact `amount_paise` and `currency = 'INR'`.
