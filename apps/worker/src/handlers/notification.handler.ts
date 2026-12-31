import type {
  LeasedOutboxRow,
  PrismaOutboxRepository,
  PrismaUnitOfWork,
  PrismaWorkerRepository,
} from '@utkarsh/db';
import type { MessageService } from '@utkarsh/integrations';
import {
  NOTIFICATION_CHANNELS,
  WORKER_CONSUMERS,
} from '../constants.js';
import {
  buildNotificationIdempotencyKey,
  parseNotificationPayload,
} from '../helpers/payload.helper.js';
import { resolveChannelVariables } from '../helpers/template.helper.js';

export interface NotificationHandlerDeps {
  uow: PrismaUnitOfWork;
  outboxRepo: PrismaOutboxRepository;
  workerRepo: PrismaWorkerRepository;
  messageService: MessageService;
}

export function createNotificationHandler(deps: NotificationHandlerDeps) {
  return async function handleNotificationRequested(
    event: LeasedOutboxRow
  ): Promise<void> {
    const parsed = parseNotificationPayload(event.payload);

    let recipientUserId = parsed.recipientUserId;
    if (!recipientUserId && parsed.customerId) {
      recipientUserId = await deps.workerRepo.findCustomerUserId(parsed.customerId);
    }

    const alreadyConsumed = await deps.uow.runInTransaction(async (tx) => {
      const claimed = await deps.outboxRepo.tryClaimConsumerEvent(
        WORKER_CONSUMERS.NOTIFICATIONS_DISPATCHER,
        event.eventId,
        tx
      );
      if (!claimed) return true;

      if (recipientUserId && parsed.channel === NOTIFICATION_CHANNELS.IN_APP) {
        await deps.workerRepo.createInAppNotification({
          userId: recipientUserId,
          title: parsed.title,
          message: parsed.message,
          relatedEntityType: event.aggregateType,
          relatedEntityId: event.aggregateId,
          actionUrl: parsed.actionUrl,
        });
      }
      return false;
    });

    if (
      alreadyConsumed ||
      parsed.channel === NOTIFICATION_CHANNELS.IN_APP ||
      !parsed.recipientContact
    ) {
      return;
    }

    const idempotencyKey = buildNotificationIdempotencyKey(
      event.eventId,
      parsed.channel,
      parsed.templateKey
    );
    const tpl = await deps.workerRepo.findLatestApprovedTemplate(
      parsed.templateKey,
      parsed.channel
    );
    const variables = resolveChannelVariables({
      channel: parsed.channel,
      templateKey: parsed.templateKey,
      variables: parsed.variables,
      ephemeralOtp: parsed.ephemeralOtp,
      template: tpl,
    });

    const dispatch = await deps.messageService.send({
      channel: parsed.channel,
      to: parsed.recipientContact,
      templateKey: parsed.templateKey,
      externalTemplateId: tpl?.externalTemplateId ?? undefined,
      variables,
      priority: parsed.ephemeralOtp ? 'URGENT' : 'NORMAL',
      userId: recipientUserId ?? undefined,
      idempotencyKey,
    });

    if (dispatch.status === 'FAILED' || !dispatch.delivery) {
      throw new Error(
        dispatch.error || `Failed to dispatch ${parsed.channel} notification`
      );
    }

    await deps.workerRepo.recordDeliveryAttempt({
      idempotencyKey,
      eventId: event.eventId,
      recipientUserId,
      templateKey: parsed.templateKey,
      channel: parsed.channel,
      provider: dispatch.delivery.provider,
      providerMessageId: dispatch.delivery.providerMessageId,
      status: dispatch.delivery.status,
    });
  };
}
