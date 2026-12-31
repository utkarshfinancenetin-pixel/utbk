import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pino } from 'pino';
import { validateServerConfig } from '@utkarsh/config';
import { OUTBOX_EVENT_TYPES } from '@utkarsh/contracts';
import {
  PrismaOutboxRepository,
  createPrismaClient,
  runMigrations,
  type PrismaClient,
} from '@utkarsh/db';
import { buildOutboxEvent } from '@utkarsh/domain';
import { MockEmailProvider, MockSmsProvider } from '@utkarsh/integrations';
import { OutboxProcessor, runOutboxRelayCycle } from '../src/outbox-relay.js';

describe('Worker Durable Outbox Relay', () => {
  const config = validateServerConfig({
    NODE_ENV: 'test',
    DATABASE_URL:
      process.env.DATABASE_URL ||
      'postgresql://utkarsh:utkarsh_dev_pw@localhost:55432/utkarsh_finance',
  });
  let prisma: PrismaClient;

  beforeAll(async () => {
    prisma = createPrismaClient(config.databaseUrl);
    await runMigrations(config.databaseUrl);
  });

  afterAll(async () => {
    await prisma.$disconnect().catch(() => {});
  });

  it('leases outbox events with SKIP LOCKED, dispatches idempotently, and marks PUBLISHED', async () => {
    const outboxRepo = PrismaOutboxRepository(prisma);
    const sms = MockSmsProvider();
    const email = MockEmailProvider();
    const logger = pino({ level: 'silent' });
    const processor = OutboxProcessor({
      prisma,
      config,
      logger,
      smsProvider: sms,
      emailProvider: email,
    });

    const ev = buildOutboxEvent({
      eventType: OUTBOX_EVENT_TYPES.NOTIFICATION_REQUESTED,
      aggregateType: 'OtpChallenge',
      aggregateId: '00000000-0000-0000-0000-000000000001',
      aggregateVersion: 1,
      correlationId: `test-corr-${Date.now()}`,
      payload: {
        channel: 'SMS',
        templateKey: 'OTP_VERIFICATION',
        recipientContact: '+918273078351',
        variables: { minutes: '5' },
        ephemeralOtpRef: '123456',
      },
    });
    await outboxRepo.enqueue(ev);

    let totalProcessed = 0;
    for (let i = 0; i < 10; i += 1) {
      const n = await runOutboxRelayCycle(prisma, processor, 'test-worker-1', logger);
      totalProcessed += n;
      if (n === 0) break;
    }
    expect(totalProcessed).toBeGreaterThanOrEqual(1);

    const outboxRow = await prisma.outboxEvent.findUnique({
      where: { id: ev.eventId },
      select: { status: true },
    });
    expect(outboxRow?.status).toBe('PUBLISHED');
    expect(sms.sentMessages.some((m) => m.idempotencyKey.startsWith(ev.eventId))).toBe(true);
  });

  it('isolates support.internal_note_added.v1 from notifications and dispatches template EMAIL jobs', async () => {
    const outboxRepo = PrismaOutboxRepository(prisma);
    const sms = MockSmsProvider();
    const email = MockEmailProvider();
    const logger = pino({ level: 'silent' });
    const processor = OutboxProcessor({
      prisma,
      config,
      logger,
      smsProvider: sms,
      emailProvider: email,
    });

    const noteEv = buildOutboxEvent({
      eventType: OUTBOX_EVENT_TYPES.SUPPORT_INTERNAL_NOTE_ADDED,
      aggregateType: 'SUPPORT_TICKET',
      aggregateId: '00000000-0000-0000-0000-000000000099',
      aggregateVersion: 1,
      correlationId: `note-corr-${Date.now()}`,
      payload: { referenceCode: 'UTK-TKT-2026-000099', internalOnly: true },
    });
    const emailEv = buildOutboxEvent({
      eventType: OUTBOX_EVENT_TYPES.NOTIFICATION_REQUESTED,
      aggregateType: 'SUPPORT_TICKET',
      aggregateId: '00000000-0000-0000-0000-000000000099',
      aggregateVersion: 2,
      correlationId: `email-corr-${Date.now()}`,
      payload: {
        channel: 'EMAIL',
        templateKey: 'TICKET_REPLIED',
        recipientContact: 'applicant.sandbox@sandbox.test',
        variables: { referenceCode: 'UTK-TKT-2026-000099' },
      },
    });

    await outboxRepo.enqueue(noteEv);
    await outboxRepo.enqueue(emailEv);

    for (let i = 0; i < 10; i += 1) {
      const n = await runOutboxRelayCycle(prisma, processor, 'test-worker-m5', logger);
      if (n === 0) break;
    }

    expect(sms.sentMessages.length).toBe(0);
    expect(email.sentEmails.some((m) => m.idempotencyKey.startsWith(emailEv.eventId))).toBe(true);
    expect(email.sentEmails.some((m) => m.idempotencyKey.startsWith(noteEv.eventId))).toBe(false);

    const delivery = await prisma.notification.findFirst({
      where: { templateKey: 'TICKET_REPLIED', channel: 'EMAIL' },
      orderBy: { createdAt: 'desc' },
      select: { templateKey: true, status: true },
    });
    expect(delivery?.templateKey).toBe('TICKET_REPLIED');
    expect(delivery?.status).toBe('ACCEPTED');
  });
});
