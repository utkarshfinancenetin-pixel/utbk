import type { Logger } from 'pino';
import type { ServerConfig } from '@utkarsh/config';
import { OUTBOX_EVENT_TYPES } from '@utkarsh/contracts';
import {
  PrismaAllocationRepository,
  PrismaAuditRepository,
  PrismaOutboxRepository,
  PrismaSupportRepository,
  PrismaUnitOfWork,
  PrismaWorkerRepository,
  type LeasedOutboxRow,
  type PrismaClient,
} from '@utkarsh/db';
import { AllocationService, SupportService } from '@utkarsh/domain';
import {
  GoogleSheetsMirrorAdapter,
  type EmailProvider,
  type SmsProvider,
  type WhatsAppProvider,
} from '@utkarsh/integrations';
import { WORKER_CONSUMERS, WORKER_TIMING } from './constants.js';
import { createWorkerMessageService } from './factories/messaging-provider.factory.js';
import {
  createIdempotentClaimHandler,
  createLeadCreatedHandler,
  createNotificationHandler,
  type OutboxEventHandler,
} from './handlers/index.js';

export interface WorkerConsumersDeps {
  prisma: PrismaClient;
  config: ServerConfig;
  logger: Logger;
  smsProvider?: SmsProvider;
  emailProvider?: EmailProvider;
  whatsappProvider?: WhatsAppProvider;
  onLeadCreated?: (leadId: string, correlationId: string) => Promise<void>;
}

export type OutboxProcessor = ReturnType<typeof OutboxProcessor>;

export function OutboxProcessor(deps: WorkerConsumersDeps) {
  const uow = PrismaUnitOfWork(deps.prisma);
  const outboxRepo = PrismaOutboxRepository(deps.prisma);
  const workerRepo = PrismaWorkerRepository(deps.prisma);
  const auditRepo = PrismaAuditRepository(deps.prisma);

  const allocationService = AllocationService(
    uow,
    PrismaAllocationRepository(deps.prisma),
    outboxRepo,
    auditRepo
  );
  const supportService = SupportService(
    uow,
    PrismaSupportRepository(deps.prisma),
    outboxRepo,
    auditRepo
  );

  const { service: messageService } = createWorkerMessageService(
    deps.config,
    deps.logger,
    {
      smsProvider: deps.smsProvider,
      emailProvider: deps.emailProvider,
      whatsappProvider: deps.whatsappProvider,
    }
  );
  const sheets = GoogleSheetsMirrorAdapter(
    deps.config.googleSheet.syncEnabled,
    deps.config.googleSheet.webAppUrl
  );

  // Strategy / Handler Registry pattern: map each event type to its handler
  const handlers: Record<string, OutboxEventHandler> = {
    [OUTBOX_EVENT_TYPES.NOTIFICATION_REQUESTED]: createNotificationHandler({
      uow,
      outboxRepo,
      workerRepo,
      messageService,
    }),
    [OUTBOX_EVENT_TYPES.LEAD_CREATED]: createLeadCreatedHandler({
      config: deps.config,
      uow,
      outboxRepo,
      workerRepo,
      allocationService,
      sheets,
      onLeadCreated: deps.onLeadCreated,
    }),
    [OUTBOX_EVENT_TYPES.SUPPORT_INTERNAL_NOTE_ADDED]: createIdempotentClaimHandler(
      WORKER_CONSUMERS.INTERNAL_NOTE_ISOLATION_GUARD,
      uow,
      outboxRepo
    ),
  };

  const defaultHandler = createIdempotentClaimHandler(
    WORKER_CONSUMERS.DEFAULT_AUDIT_CONSUMER,
    uow,
    outboxRepo
  );

  return {
    async processOne(event: LeasedOutboxRow): Promise<void> {
      const handler = handlers[event.eventType] ?? defaultHandler;
      await handler(event);
    },

    async runSlaSweep(): Promise<number> {
      const result = await supportService.runSlaSweep();
      return result.breachedCount;
    },
  };
}

import type { WorkerQueues } from './queues/index.js';

export async function runOutboxRelayCycle(
  prisma: PrismaClient,
  processor: OutboxProcessor,
  workerId: string,
  logger: Logger,
  options?: {
    outboxRepo?: PrismaOutboxRepository;
    queues?: WorkerQueues;
  }
): Promise<number> {
  const outboxRepo = options?.outboxRepo ?? PrismaOutboxRepository(prisma);
  await outboxRepo.recoverExpiredLeases();

  const events = await outboxRepo.leaseDueEvents(
    workerId,
    WORKER_TIMING.OUTBOX_BATCH_SIZE,
    WORKER_TIMING.OUTBOX_LEASE_SECONDS
  );

  const queueDispatchers: Record<string, (ev: LeasedOutboxRow) => Promise<void>> =
    options?.queues
      ? {
          [OUTBOX_EVENT_TYPES.NOTIFICATION_REQUESTED]: (ev) =>
            options.queues!.enqueueOutgoingMessage(ev),
          [OUTBOX_EVENT_TYPES.LEAD_CREATED]: (ev) =>
            options.queues!.enqueueLeadEvent(ev),
        }
      : {};

  for (const ev of events) {
    try {
      const dispatch = queueDispatchers[ev.eventType] ?? processor.processOne;
      await dispatch(ev);
      await outboxRepo.markPublished(ev.id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Outbox consumer error';
      logger.error(
        { err, eventId: ev.eventId, eventType: ev.eventType },
        'Outbox consumer failed'
      );
      await outboxRepo.markFailedWithBackoff(ev.id, ev.attempts, msg);
    }
  }

  return events.length;
}
