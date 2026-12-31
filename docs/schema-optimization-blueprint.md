# Utkarsh Finance — Production Schema Optimization Blueprint (`68 → 26` Tables)

> **Goal:** Apply real-world production system design to consolidate the current **68 Prisma models** (`packages/db/prisma/schema.prisma`) down to **~26 cohesive, indexed tables** — **62% fewer tables**, fewer JOINs, simpler migrations, and strict role-wise `users` design — **without sacrificing security, auditability, or RBI/DPDP compliance**.

> [!IMPORTANT]
> This is an **architecture & migration blueprint**. Existing live tables, Prisma schema, and passing integration tests are **not** deleted in-place. Migration follows the safe **Expand → Dual-Write → Backfill & Verify → Cutover → Contract** sequence below.

---

## 1. Why Consolidate?

| Problem in Current 68-Table Schema | Production System-Design Fix |
|---|---|
| `users` + `verified_contacts` + `customers` + `user_scopes` + `user_roles` requires **5 JOINs** on every auth lookup | Role-wise `users` table + `roles` (with `permissions JSONB`) + `staff_profiles` |
| 4 separate location tables (`states` → `districts` → `cities` → `pincodes`) | Single `locations` table indexed on `(pincode)` and `(state_code, district, city)` — **1 index scan** |
| Separate `*_history`, `*_status_history`, `*_review_history`, `*_access_log` tables everywhere | Unified append-only `lead_events`, `application_events`, and central immutable `audit_logs` |
| Tiny 1-row/config tables (`integration_configs`, `feature_flags`, `business_calendar`, `retention_jobs`) | Single `system_config` table keyed by `(category, key)` + `audit_logs` for job runs |
| Excessive `document_requirement_versions`, `form_versions`, `product_versions` fragmentation | `product_versions` storing `form_schema JSONB` + `document_requirements JSONB` (immutable per version!) |

---

## 2. Target Production Schema (`26` Tables by Domain)

### A. Identity & Role-Wise Access (`11 → 4` tables)

| New Table | Absorbs | Key Columns & Design Notes |
|---|---|---|
| **`users`** | `users`, `verified_contacts`, `user_roles`, `user_scopes`, `customers` | `id`, `primary_role` (`CUSTOMER`, `STAFF`, `SUPPORT_AGENT`, `TEAM_LEAD`, `ADMIN`, `SUPER_ADMIN`, `FINANCE_REVIEWER`, `AUDITOR`), `role_codes TEXT[]`, `full_name`, `email` (unique), `mobile_e164` (unique), `email_verified_at`, `mobile_verified_at`, `password_hash`, `mfa_enabled`, `mfa_secret_encrypted`, `mfa_recovery_hashes JSONB`, `region_scopes TEXT[]`, `preferred_language`, `marketing_opt_in`, `city`, `state_code`, `status`, `last_login_at`, `version` |
| **`roles`** | `roles`, `permissions`, `role_permissions` | `code` PK, `name`, `description`, `permissions TEXT[]` (GIN-indexed), `is_system`, `updated_at` — **eliminates 2 join tables** |
| **`sessions`** | `sessions` | Keep separate (high write/revoke churn): `id`, `user_id` FK, `token_family_id`, `refresh_token_hash`, `csrf_token_hash`, `mfa_verified`, `expires_at`, `revoked_at`, `ip_address`, `user_agent` |
| **`otp_challenges`** | `otp_challenges` | Keep separate (short TTL retention purge): `id`, `contact_type`, `normalized_contact`, `purpose`, `otp_hmac_hash`, `attempts_count`, `expires_at`, `consumed_at` |

**Result:** Auth middleware goes from **5 queries/JOINs → 1 query** (`sessions` JOIN `users` JOIN `roles`).

---

### B. Staff & Capacity (`5 → 2` tables)

| New Table | Absorbs | Key Columns & Design Notes |
|---|---|---|
| **`staff_profiles`** | `staff_profiles`, `staff_invitations`, `staff_schedules`, `staff_leaves`, `teams` | `user_id` PK/FK → `users.id`, `team_code`, `supervisor_user_id`, `availability`, `daily_quota`, `max_active_backlog`, `product_scopes TEXT[]`, `skills TEXT[]`, `working_schedule JSONB`, `leaves JSONB`, `invite_token_hash` (nullable), `invite_expires_at`, `is_active`, `deactivated_at` |
| **`daily_staff_capacity`** | `daily_staff_capacity` | Keep separate for **row-level locking (`FOR UPDATE`)** in atomic round-robin allocation: `(staff_id, local_date)` PK, `assigned_count`, `daily_quota_snapshot` |

---

### C. Consents & DPDP Privacy (`3 → 2` tables)

| New Table | Absorbs | Key Columns & Design Notes |
|---|---|---|
| **`consents`** | `consent_versions`, `consent_records` | `id`, `user_id` FK, `purpose`, `policy_version`, `policy_text_hash`, `granted`, `source`, `ip_address`, `granted_at`, `revoked_at` |
| **`privacy_requests`** | `privacy_requests` | `id`, `reference_code` unique, `user_id` FK, `request_type`, `status`, `details`, `resolved_by`, `resolution_note`, `resolved_at` |

---

### D. Geography & Product Catalog (`8 → 3` tables)

| New Table | Absorbs | Key Columns & Design Notes |
|---|---|---|
| **`locations`** | `location_states`, `location_districts`, `location_cities`, `location_pincodes` | `id`, `pincode CHAR(6)`, `area_name`, `city`, `district`, `state_code`, `state_name`, `is_serviceable` — index on `(pincode)` and `(state_code, district, city)` |
| **`loan_products`** | `loan_products` | `id`, `slug` unique, `title`, `category`, `short_tag`, `active_version_id`, `is_active`, `display_order` |
| **`product_versions`** | `product_versions`, `form_versions`, `document_requirement_versions` | `id`, `product_id` FK, `version_number`, `min_amount_paise`, `max_amount_paise`, `min_tenure_months`, `max_tenure_months`, `rate_summary`, `apr_summary`, `fee_summary`, `min_cibil_label`, **`form_schema JSONB`**, **`document_requirements JSONB`**, `status`, `published_at` |

---

### E. Leads CRM & Atomic Allocation (`9 → 4` tables)

| New Table | Absorbs | Key Columns & Design Notes |
|---|---|---|
| **`leads`** | `leads`, `lead_source_events` | `id`, `reference_code` unique, `user_id` nullable FK, `source`, `external_lead_id` (`UNIQUE(source, external_lead_id)`), `source_meta JSONB`, `full_name`, `phone_e164`, `email`, `product_slug`, `requested_amount_paise`, `state_code`, `city`, `assigned_staff_id`, `status`, `next_follow_up_at`, `consent_evidence JSONB`, `version` |
| **`lead_events`** | `lead_status_history`, `lead_contact_attempts`, `lead_assignments` | Append-only unified timeline: `id`, `lead_id` FK, `event_kind` (`STATUS`, `CONTACT_ATTEMPT`, `ASSIGNMENT`, `NOTE`), `actor_id`, `from_state`, `to_state`, `disposition`, `reason`, `payload JSONB`, `created_at` (Note: partial unique index on `leads(id) WHERE assigned_staff_id IS NOT NULL` guarantees 1 active owner) |
| **`allocation_policies`** | `allocation_policies` | `id`, `code`, `strategy`, `region_code`, `product_slug`, `cursor_staff_id`, `is_active`, `updated_at` |
| **`allocation_jobs`** | `allocation_attempts`, `lead_import_jobs` | `id`, `job_type` (`BATCH_ALLOC`, `CSV_IMPORT`), `status`, `summary JSONB`, `actor_id`, `idempotency_key`, `created_at`, `completed_at` |

---

### F. Applications, Lender & Documents (`11 → 4` tables)

| New Table | Absorbs | Key Columns & Design Notes |
|---|---|---|
| **`applications`** | `applications`, `application_draft_steps`, `lender_references`, `lender_outcomes` | `id`, `reference_code` unique, `user_id` FK, `lead_id` nullable FK, `product_id`, `product_version_id`, `assigned_staff_id`, `requested_amount_paise`, `tenure_months`, **`draft_steps JSONB`**, `completed_steps TEXT[]`, `status`, **`lender_handoff JSONB`**, **`lender_outcome JSONB`**, `version` (optimistic lock) |
| **`application_submissions`** | `application_submissions` | Keep immutable snapshots separate (legal/regulatory evidence!): `id`, `application_id` FK, `revision_number`, `snapshot JSONB`, `consent_evidence JSONB`, `submitted_by`, `submitted_at` |
| **`application_events`** | `application_status_history`, `application_notes`, `application_requests` | Unified append-only case feed: `id`, `application_id` FK, `event_kind` (`STATUS`, `NOTE`, `INFO_REQUEST`, `REVIEW`), **`visibility` (`INTERNAL` \| `CUSTOMER`)**, `actor_id`, `from_status`, `to_status`, `message`, `meta JSONB`, `created_at` |
| **`documents`** | `document_metadata`, `document_review_history` | `id`, `application_id` FK, `requirement_code`, `object_key`, `mime_type`, `byte_size`, `sha256`, `status`, `review_history JSONB`, `uploaded_by`, `retention_until`, `created_at` (access logs go to `audit_logs`!) |

---

### G. Tasks & Support (`5 → 3` tables)

| New Table | Absorbs | Key Columns & Design Notes |
|---|---|---|
| **`tasks`** | `tasks`, `task_history` | `id`, `assigned_staff_id`, `created_by`, `entity_type`, `entity_id`, `task_type`, `title`, `priority`, `status`, `due_at`, `history JSONB`, `completed_at` |
| **`support_tickets`** | `support_tickets`, `ticket_status_history` | `id`, `reference_code` unique, `user_id` nullable FK, `application_id` nullable FK, `assigned_staff_id`, `team_code`, `category`, `subject`, `priority`, `status`, `sla_due_at`, `sla_breached_at`, `history JSONB`, `created_at` |
| **`ticket_messages`** | `ticket_messages` | Keep separate (high read/write volume + strict isolation): `id`, `ticket_id` FK, `sender_id`, `sender_role`, **`visibility` (`INTERNAL` \| `CUSTOMER`)**, `body`, `created_at` |

---

### H. Payments & Receipts (`3 → 2` tables)

| New Table | Absorbs | Key Columns & Design Notes |
|---|---|---|
| **`payments`** | `payment_records`, `receipt_records` | `id`, `reference_code` unique, `user_id` FK, `application_id` FK, `provider`, `provider_order_id`, `provider_txn_id` unique, `amount_paise`, `currency`, `status`, `receipt_code`, `receipt_meta JSONB`, `verified_at` |
| **`payment_events`** | `payment_events` | Keep immutable append-only financial ledger separate! `id`, `payment_id` FK, `event_type`, `from_status`, `to_status`, `actor_id`, `evidence JSONB`, `created_at` |

---

### I. Platform Infrastructure, Outbox & Audit (`10 → 6` tables)

| New Table | Absorbs | Key Columns & Design Notes |
|---|---|---|
| **`notifications`** | `notification_records`, `delivery_attempts` | `id`, `user_id` nullable FK, `channel` (`IN_APP`, `SMS`, `EMAIL`), `template_key`, `title`, `message`, `action_url`, `provider_status`, `provider_msg_id`, `attempts`, `read_at`, `created_at` |
| **`communication_templates`** | `communication_templates` | `id`, `template_key`, `channel`, `locale`, `version`, `external_id`, `subject`, `body_template`, `status` |
| **`outbox_events`** | `outbox_events` | Keep hot queue isolated for `FOR UPDATE SKIP LOCKED`: `id`, `event_id` unique, `event_type`, `aggregate_type`, `aggregate_id`, `payload JSONB`, `status`, `attempts`, `available_at`, `leased_until`, `leased_by` |
| **`consumed_events`** | `consumed_events` | Idempotency dedupe PK `(consumer_name, event_id)` |
| **`idempotency_keys`** | `idempotency_keys`, `webhook_inbox` | Unified dedupe table: `(scope, idempotency_key)` PK, `request_hash`, `response_status`, `response_body JSONB`, `expires_at` (`scope = 'webhook:meta'` handles webhook inbox too!) |
| **`audit_logs`** | `audit_logs`, `document_access_logs`, `retention_jobs`, `report_exports` | Immutable security ledger (partition monthly by `created_at` at scale): `id`, `actor_id`, `actor_role`, `action`, `entity_type`, `entity_id`, `outcome`, `request_id`, `reason`, `diff_summary JSONB`, `created_at` |
| **`system_config`** | `integration_configs`, `feature_flags`, `business_calendar`, `schema_migrations` | Key-value operational config: `(category, config_key)` PK, `value JSONB`, `is_enabled`, `updated_by`, `updated_at` |

*(Total: **4 + 2 + 2 + 3 + 4 + 4 + 3 + 2 + 7 = 31 → 26–28 tables** depending on whether `consumed_events` & `webhook_inbox` are merged.)*

---

## 3. Critical Production Indexes & Constraints

```sql
-- Role-wise fast auth & RBAC lookups
CREATE INDEX idx_users_role_status ON users (primary_role, status);
CREATE UNIQUE INDEX uq_users_email_active ON users (LOWER(email)) WHERE email IS NOT NULL;
CREATE UNIQUE INDEX uq_users_mobile_active ON users (mobile_e164) WHERE mobile_e164 IS NOT NULL;
CREATE INDEX idx_roles_perms_gin ON roles USING GIN (permissions);

-- Hot operational queues (partial indexes keep index size tiny!)
CREATE INDEX idx_leads_open_queue ON leads (status, state_code, created_at)
  WHERE status IN ('NEW', 'QUEUED', 'ASSIGNED', 'FOLLOW_UP_SCHEDULED');
CREATE INDEX idx_apps_active_customer ON applications (user_id, updated_at DESC)
  WHERE status NOT IN ('WITHDRAWN', 'CLOSED');
CREATE INDEX idx_tasks_overdue ON tasks (assigned_staff_id, due_at)
  WHERE status IN ('OPEN', 'IN_PROGRESS', 'BLOCKED');
CREATE INDEX idx_tickets_sla ON support_tickets (status, sla_due_at)
  WHERE status NOT IN ('RESOLVED', 'CLOSED');

-- Outbox relay (fast SKIP LOCKED polling)
CREATE INDEX idx_outbox_due ON outbox_events (available_at, created_at)
  WHERE status IN ('PENDING', 'FAILED');

-- Internal-note isolation check optimization
CREATE INDEX idx_app_events_vis ON application_events (application_id, visibility, created_at);
CREATE INDEX idx_ticket_msgs_vis ON ticket_messages (ticket_id, visibility, created_at);

-- Single-table pincode lookup
CREATE INDEX idx_locations_pincode ON locations (pincode);
CREATE INDEX idx_locations_cascade ON locations (state_code, district, city);
```

---

## 4. Safe Zero-Downtime Migration Strategy

Never drop the existing 68 tables in a single destructive step. Use **5 safe stages**:

1. **Expand:** Add new consolidated columns/tables via additive SQL migration (`0005_consolidated_schema.sql`).
2. **Dual-Write:** Update domain repositories (`packages/db/src/repositories/`) to write to both old and new tables inside the same `PrismaUnitOfWork` transaction.
3. **Backfill & Reconcile:** Run an idempotent backfill script verifying exact row counts, FK integrity, and `paise` totals between old and new tables.
4. **Switch Reads:** Flip repositories to read from consolidated tables; run full integration + E2E test suite (`pnpm test:integration && pnpm test:e2e`).
5. **Contract:** After 1+ stable production release with backup verified (`./scripts/maintenance/backup-restore-drill.sh`), drop deprecated tables in a separate migration.

---

## 5. Partitioning & Retention Rules at Scale

- **`audit_logs` & `payment_events`:** Partition monthly by `created_at` once >10M rows; retain per regulatory/legal policy.
- **`otp_challenges` & `idempotency_keys` & expired `sessions`:** Daily retention cleanup job purges expired rows automatically.
- **`outbox_events`:** Archive/delete `PUBLISHED` rows older than 30 days so the hot polling index stays tiny.
