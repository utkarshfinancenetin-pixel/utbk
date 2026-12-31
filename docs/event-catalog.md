# Durable Event Catalog & Outbox Topology

Utkarsh Finance uses a PostgreSQL **Transactional Outbox** (`outbox_events`) + idempotent consumer deduplication (`consumed_events`) instead of ephemeral in-memory `EventEmitter` calls.

## Envelope Contract (`OutboxEventEnvelope`)

Every outbox row stores:
- `event_id` (UUID v4), `event_type` (versioned string, e.g. `lead.created.v1`)
- `aggregate_type`, `aggregate_id`, `aggregate_version`
- `occurred_at` (UTC ISO timestamp), `correlation_id`, `causation_id`
- `actor_id`, `actor_type` (`USER` | `SYSTEM` | `WEBHOOK` | `WORKER`)
- `schema_version`, minimal reference `payload` (never OTPs, raw Aadhaar, passwords, or internal support notes)

## Processing Flow & Recovery

```text
API Domain Transaction (PostgreSQL)
  ├── Business Table INSERT/UPDATE
  ├── Audit Log Entry
  └── Outbox INSERT (PENDING)
           │
           ▼ (After Commit)
Worker Poll (`apps/worker/src/outbox-relay.ts`)
  ├── recoverExpiredLeases()  -> resets stuck LEASED rows whose leased_until < NOW()
  ├── SELECT ... FOR UPDATE SKIP LOCKED (leases batch up to 20)
  ├── Consumer checks consumed_events PK (consumer_name, event_id)
  └── Success -> markPublished() | Error -> exponential backoff + jitter -> >8 attempts -> DLQ
```

## Event Catalog (`OUTBOX_EVENT_TYPES`)

| Event Type | Producer Service | Consumers / Effect | PII / Safety Rule |
|---|---|---|---|
| `identity.user_registered.v1` | `IdentityService` | Audit log | Email/phone masked in audit |
| `identity.contact_verified.v1` | `IdentityService` | Audit / welcome state | No raw OTP in payload |
| `identity.staff_invited.v1` | `StaffService` | Audit + `notification.requested.v1` (`STAFF_INVITE`) | Token hash only in DB |
| `identity.session_revoked.v1` | `IdentityService` | Security audit | Session UUID only |
| `lead.created.v1` | `LeadsService` | `AllocationService.allocateSingleLeadSystem` (`lead-created-orchestrator`) + optional one-way Google Sheet mirror | Requires `eligibleForAutoAllocation` |
| `lead.assigned.v1`, `lead.reassigned.v1` | `AllocationService` | Notification dispatch to assigned staff | Includes masked ref |
| `application.submitted.v1` | `ApplicationsService` | Customer submission acknowledgement `IN_APP` + intake visibility | Zero-fee invariant verified |
| `application.information_requested.v1` | `ApplicationsService` | Customer `IN_APP` clarification notification | Customer-safe prompt only |
| `application.lender_outcome_recorded.v1` | `PaymentsAndReportingService` | Customer outcome notification + audit | Requires `evidence_reference` |
| `support.ticket_created.v1` | `SupportService` | Email + `IN_APP` acknowledgement | Public/customer-safe summary |
| `support.customer_message_added.v1` | `SupportService` | Customer or assigned staff `IN_APP`/`EMAIL` update | Strictly `CUSTOMER_VISIBLE` only |
| `support.internal_note_added.v1` | `SupportService` | `internal-note-isolation-guard` (audit-only claim; **never** triggers external alerts) | Never sent to customer/email/SMS |
| `support.ticket_resolved.v1`, `support.ticket_reopened.v1` | `SupportService` | Audit + status timeline | Customer-visible transition only |
| `consent.granted.v1`, `consent.revoked.v1`, `privacy.requested.v1` | `PrivacyAndCommsService` | Audit & marketing suppression | Versioned consent purpose only |
| `payment.status_verified.v1`, `payment.reconciliation_required.v1`, `receipt.generated.v1` | `PaymentsAndReportingService` | Verified receipt `IN_APP` notification + Finance audit | Never states payment = approval |
| `notification.requested.v1` | Multiple domain services | `notifications-dispatcher` -> `notification_records` (`IN_APP`), `MailpitEmailProvider`/`MockEmailProvider`, `MockSmsProvider` -> `delivery_attempts` | Idempotent key `(eventId, channel, templateKey)` |
