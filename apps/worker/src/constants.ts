export const WORKER_CONSUMERS = {
  NOTIFICATIONS_DISPATCHER: 'notifications-dispatcher',
  LEAD_CREATED_ORCHESTRATOR: 'lead-created-orchestrator',
  INTERNAL_NOTE_ISOLATION_GUARD: 'internal-note-isolation-guard',
  DEFAULT_AUDIT_CONSUMER: 'default-audit-consumer',
} as const;

export const NOTIFICATION_CHANNELS = {
  SMS: 'SMS',
  EMAIL: 'EMAIL',
  WHATSAPP: 'WHATSAPP',
  IN_APP: 'IN_APP',
} as const;

export type NotificationChannel =
  (typeof NOTIFICATION_CHANNELS)[keyof typeof NOTIFICATION_CHANNELS];

export const WORKER_TIMING = {
  RELAY_POLL_INTERVAL_MS: 1_500,
  SLA_SWEEP_INTERVAL_MS: 60_000,
  OUTBOX_BATCH_SIZE: 20,
  OUTBOX_LEASE_SECONDS: 30,
  DEFAULT_BATCH_CONCURRENCY: 5,
} as const;
