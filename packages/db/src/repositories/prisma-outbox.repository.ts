import type { OutboxEventEnvelope } from '@utkarsh/contracts';
import type { TransactionContext } from '@utkarsh/domain';
import { Prisma, type PrismaClient, getPrismaExecutor } from '../client.js';

export interface LeasedOutboxRow {
  id: string;
  eventId: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  aggregateVersion: number;
  correlationId: string;
  causationId: string | null;
  actorId: string | null;
  actorType: string;
  schemaVersion: number;
  payload: Record<string, unknown>;
  attempts: number;
}

export type PrismaOutboxRepository = ReturnType<typeof PrismaOutboxRepository>;

export function PrismaOutboxRepository(prisma: PrismaClient) {
  return {
    async enqueue(event: OutboxEventEnvelope, tx?: TransactionContext): Promise<void> {
      const db = getPrismaExecutor(prisma, tx);
      await db.outboxEvent.create({
        data: {
          id: /^[0-9a-f-]{36}$/i.test(event.eventId) ? event.eventId : undefined,
          eventType: event.eventType,
          status: 'PENDING',
          payload: {
            eventId: event.eventId,
            aggregateType: event.aggregateType,
            aggregateId: event.aggregateId,
            aggregateVersion: event.aggregateVersion,
            correlationId: event.correlationId,
            causationId: event.causationId ?? null,
            actorId: event.actorId ?? null,
            actorType: event.actorType ?? 'SYSTEM',
            schemaVersion: event.schemaVersion,
            data: event.payload ?? {},
          } as Prisma.InputJsonValue,
        },
      });
    },

    async leaseDueEvents(
      _workerId: string,
      batchSize = 20,
      leaseSeconds = 30
    ): Promise<LeasedOutboxRow[]> {
      const rows = await prisma.$queryRaw<
        Array<{
          id: string;
          event_type: string;
          payload: Record<string, unknown>;
          attempts: number;
        }>
      >`
        WITH candidate AS (
          SELECT id
          FROM outbox_events
          WHERE status IN ('PENDING', 'FAILED')
            AND available_at <= NOW()
          ORDER BY available_at ASC, created_at ASC
          LIMIT ${batchSize}
          FOR UPDATE SKIP LOCKED
        )
        UPDATE outbox_events o
        SET status = 'LEASED',
            available_at = NOW() + (${String(leaseSeconds)} || ' seconds')::interval
        FROM candidate
        WHERE o.id = candidate.id
        RETURNING o.id, o.event_type, o.payload, o.attempts
      `;

      return rows.map((r) => {
        const envelope = (r.payload ?? {}) as Record<string, unknown>;
        const data =
          envelope.data && typeof envelope.data === 'object'
            ? (envelope.data as Record<string, unknown>)
            : envelope;
        return {
          id: r.id,
          eventId: typeof envelope.eventId === 'string' ? envelope.eventId : r.id,
          eventType: r.event_type,
          aggregateType:
            typeof envelope.aggregateType === 'string' ? envelope.aggregateType : 'SYSTEM',
          aggregateId:
            typeof envelope.aggregateId === 'string' ? envelope.aggregateId : r.id,
          aggregateVersion:
            typeof envelope.aggregateVersion === 'number' ? envelope.aggregateVersion : 1,
          correlationId:
            typeof envelope.correlationId === 'string' ? envelope.correlationId : r.id,
          causationId:
            typeof envelope.causationId === 'string' ? envelope.causationId : null,
          actorId: typeof envelope.actorId === 'string' ? envelope.actorId : null,
          actorType:
            typeof envelope.actorType === 'string' ? envelope.actorType : 'SYSTEM',
          schemaVersion:
            typeof envelope.schemaVersion === 'number' ? envelope.schemaVersion : 1,
          payload: data,
          attempts: r.attempts,
        };
      });
    },

    async markPublished(id: string): Promise<void> {
      await prisma.outboxEvent.update({
        where: { id },
        data: { status: 'PUBLISHED' },
      });
    },

    async markFailedWithBackoff(
      id: string,
      currentAttempts: number,
      _errorMessage: string,
      maxAttempts = 6
    ): Promise<void> {
      const nextAttempts = currentAttempts + 1;
      const isDlq = nextAttempts >= maxAttempts;
      const delaySeconds =
        Math.min(300, Math.pow(2, nextAttempts) * 2) + Math.floor(Math.random() * 5);

      await prisma.outboxEvent.update({
        where: { id },
        data: {
          status: isDlq ? 'DLQ' : 'FAILED',
          attempts: nextAttempts,
          availableAt: new Date(Date.now() + delaySeconds * 1000),
        },
      });
    },

    async recoverExpiredLeases(): Promise<number> {
      const res = await prisma.outboxEvent.updateMany({
        where: { status: 'LEASED', availableAt: { lt: new Date() } },
        data: { status: 'FAILED' },
      });
      return res.count;
    },

    async tryClaimConsumerEvent(
      consumerName: string,
      eventId: string,
      tx?: TransactionContext
    ): Promise<boolean> {
      const db = getPrismaExecutor(prisma, tx);
      const key = `${consumerName}:${eventId}`;
      const existing = await db.systemConfig.findUnique({
        where: { category_key: { category: 'CONSUMED_EVENT', key } },
        select: { key: true },
      });
      if (existing) return false;
      await db.systemConfig.create({
        data: {
          category: 'CONSUMED_EVENT',
          key,
          isEnabled: true,
          value: { consumerName, eventId, claimedAt: new Date().toISOString() } as Prisma.InputJsonValue,
        },
      });
      return true;
    },

    async getOperationalStats(): Promise<{
      pendingCount: number;
      leasedCount: number;
      failedCount: number;
      dlqCount: number;
      oldestPendingAgeSeconds: number;
    }> {
      const groups = await prisma.outboxEvent.groupBy({
        by: ['status'],
        _count: { _all: true },
        _min: { createdAt: true },
      });

      const countByStatus = new Map<string, number>();
      let oldestPendingAt: Date | null = null;

      for (const g of groups) {
        countByStatus.set(g.status, g._count._all);
        if ((g.status === 'PENDING' || g.status === 'FAILED') && g._min.createdAt) {
          if (!oldestPendingAt || g._min.createdAt < oldestPendingAt) {
            oldestPendingAt = g._min.createdAt;
          }
        }
      }

      const oldestPendingAgeSeconds = oldestPendingAt
        ? Math.max(0, Math.floor((Date.now() - oldestPendingAt.getTime()) / 1000))
        : 0;

      return {
        pendingCount: countByStatus.get('PENDING') ?? 0,
        leasedCount: countByStatus.get('LEASED') ?? 0,
        failedCount: countByStatus.get('FAILED') ?? 0,
        dlqCount: countByStatus.get('DLQ') ?? 0,
        oldestPendingAgeSeconds,
      };
    },

    async replayDlqEvent(eventId: string): Promise<boolean> {
      const res = await prisma.outboxEvent.updateMany({
        where: { id: eventId, status: 'DLQ' },
        data: { status: 'PENDING', attempts: 0, availableAt: new Date() },
      });
      return res.count > 0;
    },
  };
}
