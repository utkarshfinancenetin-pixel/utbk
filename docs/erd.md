# Utkarsh Finance — PostgreSQL ERD & Data Model

## 1. Entity Relationship Diagram

```mermaid
erDiagram
    users ||--o{ verified_contacts : has
    users ||--o{ sessions : owns
    users ||--o{ user_roles : assigned
    roles ||--o{ user_roles : grants
    roles ||--o{ role_permissions : has
    permissions ||--o{ role_permissions : mapped
    users ||--o{ user_scopes : scoped
    users ||--o| staff_profiles : extends
    teams ||--o{ staff_profiles : contains
    staff_profiles ||--o{ staff_schedules : defines
    staff_profiles ||--o{ staff_leaves : takes
    staff_profiles ||--o{ daily_staff_capacity : tracks

    users ||--o| customers : extends
    customers ||--o{ consent_records : grants
    consent_versions ||--o{ consent_records : versions
    customers ||--o{ privacy_requests : submits

    loan_products ||--o{ product_versions : versions
    product_versions ||--o{ form_versions : defines
    form_versions ||--o{ document_requirement_versions : requires

    location_states ||--o{ location_districts : contains
    location_districts ||--o{ location_cities : contains
    location_cities ||--o{ location_pincodes : maps

    leads }o--o| customers : linked_after_verification
    leads }o--o| loan_products : requests
    leads ||--o{ lead_source_events : originates
    leads ||--o{ lead_contact_attempts : logs
    leads ||--o{ lead_status_history : transitions
    leads ||--o{ lead_assignments : assigned_via
    staff_profiles ||--o{ lead_assignments : owns
    leads ||--o{ allocation_attempts : queued_for

    customers ||--o{ applications : submits
    leads ||--o{ applications : converts_to
    product_versions ||--o{ applications : uses
    form_versions ||--o{ applications : snapshot
    applications ||--o{ application_draft_steps : saves
    applications ||--o{ application_submissions : snapshots
    applications ||--o{ application_status_history : tracks
    applications ||--o{ application_reviews : reviewed_by
    applications ||--o{ application_notes : annotated
    applications ||--o{ application_requests : requests_info
    applications ||--o{ lender_references : handed_off
    applications ||--o{ lender_outcomes : decided
    applications ||--o{ document_metadata : attaches
    document_metadata ||--o{ document_review_history : audited
    document_metadata ||--o{ document_access_logs : accessed

    applications ||--o{ tasks : triggers
    leads ||--o{ tasks : triggers
    staff_profiles ||--o{ tasks : executes
    tasks ||--o{ task_history : logs

    customers ||--o{ support_tickets : opens
    applications ||--o{ support_tickets : relates_to
    support_tickets ||--o{ ticket_messages : contains
    support_tickets ||--o{ ticket_status_history : tracks

    applications ||--o{ payment_records : links
    payment_records ||--o{ payment_events : appends
    payment_records ||--o| receipt_records : issues

    users ||--o{ notification_records : receives
    communication_templates ||--o{ delivery_attempts : renders
    outbox_events ||--o{ consumed_events : processed_by
    users ||--o{ audit_logs : performs
```

## 2. Core Design Rules & Constraints

1. **Primary Keys:** `UUID` (`gen_random_uuid()`) across all tables; human-readable unique references (`UTK-LEAD-YYYY-NNNNNN`, `UTK-APP-YYYY-NNNNNN`, `UTK-TKT-YYYY-NNNNNN`, `UTK-RCP-YYYY-NNNNNN`) generated via PostgreSQL atomic sequences (never client-generated, never encoding PII/DOB/region).
2. **Money & Precision:** All monetary amounts stored as `BIGINT` minor units (`paise`, e.g., `₹5,00,000` = `50000000` paise) + `currency CHAR(3) DEFAULT 'INR'`. Never floating-point money.
3. **Timestamps & Timezone:** All timestamps stored as `TIMESTAMPTZ` in UTC; business date boundaries (`daily_staff_capacity.local_business_date`) evaluated in `Asia/Kolkata` (`IST`).
4. **Concurrency Control:** `version INTEGER NOT NULL DEFAULT 1` on `leads`, `applications`, `support_tickets`, `staff_profiles`, and `allocation_policies`.
5. **Key Uniqueness & Partial Indexes:**
   - `leads`: `UNIQUE (source, source_external_id) WHERE source_external_id IS NOT NULL`
   - `lead_assignments`: `UNIQUE (lead_id) WHERE ended_at IS NULL` (guarantees at most ONE active primary assignment per lead at database level)
   - `daily_staff_capacity`: `UNIQUE (staff_id, local_business_date)`
   - `verified_contacts`: `UNIQUE (contact_type, normalized_value) WHERE verified_at IS NOT NULL`
   - `consumed_events`: `UNIQUE (consumer_name, event_id)`
   - `idempotency_keys`: `UNIQUE (scope, idempotency_key)`
   - `payment_records`: `UNIQUE (provider, provider_transaction_id) WHERE provider_transaction_id IS NOT NULL`
6. **Composite Query Indexes:**
   - `leads(status, assigned_staff_id, created_at DESC)`
   - `applications(customer_id, status, updated_at DESC)`
   - `tasks(assigned_to_staff_id, status, due_at)`
   - `support_tickets(assigned_team_id, status, sla_due_at)`
   - `outbox_events(status, available_at) WHERE status IN ('PENDING', 'FAILED')`
