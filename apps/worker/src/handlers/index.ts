import type {
  LeasedOutboxRow,
  PrismaOutboxRepository,
  PrismaUnitOfWork,
} from '@utkarsh/db';

export type OutboxEventHandler = (event: LeasedOutboxRow) => Promise<void>;

export function createIdempotentClaimHandler(
  consumerName: string,
  uow: PrismaUnitOfWork,
  outboxRepo: PrismaOutboxRepository
): OutboxEventHandler {
  return async (event: LeasedOutboxRow) => {
    await uow.runInTransaction((tx) =>
      outboxRepo.tryClaimConsumerEvent(consumerName, event.eventId, tx)
    );
  };
}

export * from './notification.handler.js';
export * from './lead-created.handler.js';
