# Operations, Monitoring, Backup & Recovery Runbook

## 1. Processes & Ports

| Service | Package | Local Port | Responsibility |
|---|---|---|---|
| Web UI | `apps/web` | `5173` (dev) / nginx `80` | Public website + Customer / Staff / Admin portals |
| REST API | `apps/api` | `4000` | `/api/v1` transport, Joi validation, RBAC/MFA, CSRF, transactional mutations |
| Background Worker | `apps/worker` | — | `FOR UPDATE SKIP LOCKED` outbox relay, auto-allocation, SMS/Email dispatch, 60s SLA breach sweep |
| PostgreSQL 16 | Docker (`utkarsh-postgres`) | `55432` | Canonical ACID business data + outbox + audit logs |
| Redis 7 | Docker (`utkarsh-redis`) | `56379` | Rate-limit counters & transient coordination (non-canonical) |
| Mailpit | Docker (`utkarsh-mailpit`) | `11025` / `18025` | Sandbox email capture UI |

## 2. Health, Metrics & Alerting

- **Liveness:** `GET /api/v1/health/live`
- **Readiness:** `GET /api/v1/health/ready` (checks `SELECT 1` on PostgreSQL and `PING` on Redis; returns `503` if degraded).
- **Redacted Structured Logging:** Pino logs omit `otp`, `password`, `token`, `secret`, and `ephemeralOtpRef`, carrying `requestId` / `correlationId` across API and Worker.
- **Starter Alerts:** See `infra/monitoring/alerts.yml` for suggested thresholds on:
  - Outbox `PENDING`/`FAILED` oldest age > 2 minutes
  - Any `DLQ` rows appearing in `outbox_events`
  - Unacknowledged `payment.reconciliation_required` records
  - Excessive `429` OTP/auth spikes

## 3. Incident Triage & DLQ Replay

1. **Inspect failed/DLQ outbox rows:**
   ```sql
   SELECT event_id, event_type, aggregate_id, attempts, last_error, created_at
   FROM outbox_events WHERE status IN ('FAILED', 'DLQ') ORDER BY created_at DESC LIMIT 50;
   ```
2. **Inspect webhook delivery failures:**
   ```sql
   SELECT provider, external_event_id, event_type, status, last_error
   FROM webhook_inbox WHERE status IN ('FAILED', 'DLQ') ORDER BY received_at DESC LIMIT 50;
   ```
3. **Controlled replay after fixing root cause:**
   Reset specific verified safe `DLQ` events back to `'PENDING'` (`attempts = 0`, `available_at = NOW()`). Consumers are strictly idempotent via `consumed_events(consumer_name, event_id)`.

## 4. Backup, PITR & Restore Drill

- **Automated Drill Script:** Run `./scripts/maintenance/backup-restore-drill.sh`.
  - Executes `pg_dump --format=custom` against `utkarsh_finance`.
  - Creates a temporary scratch database (`utkarsh_restore_drill`), restores the dump with `pg_restore`, reconciles key table counts (`users`, `leads`, `applications`, `outbox_events`) against source DB, and drops the temporary scratch DB.
- **Production Policy:** Enable managed PostgreSQL WAL archiving (PITR), encrypted daily snapshots retained in-region (`ap-south-1` / Mumbai), and quarterly restore tests.

## 5. Deployment & Rollback Plan

- Deploy migrations cleanly first via `corepack pnpm db:migrate` (strictly additive backward-compatible SQL; checksum-verified in `schema_migrations`).
- Roll API and Worker containers independently (`infra/docker/Dockerfile.api`, `infra/docker/Dockerfile.worker`) while keeping feature flags conservative.
- Never blindly run destructive DOWN SQL migrations on live customer data; roll forward with corrective additive migrations or revert app image version against compatible schema.
