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

const MULTI_CHANNEL_TEMPLATE_KEYS = new Set([
  'APPLICATION_SUBMITTED',
  'APPLICATION_LENDER_OUTCOME',
  'RECEIPT_GENERATED',
  'TICKET_CREATED',
  'TICKET_REPLIED',
  'STAFF_INVITE',
  'LEAD_ASSIGNED',
]);

const BANNER_BASE_URL = 'https://www.utkarshfinance.net/banners';

function extractRefCode(
  variables: Record<string, string>,
  message: string
): string {
  if (variables.referenceCode) return variables.referenceCode;
  const match = message.match(/UTK-[A-Z0-9]+-\d{4}-\d+/);
  return match ? match[0] : 'UTK-REF';
}

function buildOrderedTemplateVars(
  templateKey: string,
  name: string,
  referenceCode: string,
  channel: 'EMAIL' | 'WHATSAPP'
): Record<string, string> {
  if (channel === 'WHATSAPP') {
    const headerImageUrl = `${BANNER_BASE_URL}/utkarsh_${templateKey.toLowerCase()}.png`;
    if (templateKey === 'LEAD_ASSIGNED') {
      return { headerImageUrl, referenceCode };
    }
    if (templateKey === 'STAFF_INVITE') {
      return { headerImageUrl, name };
    }
    return { headerImageUrl, name, referenceCode };
  }
  return { name, referenceCode };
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

    if (alreadyConsumed) {
      return;
    }

    // Automatic Email + WhatsApp fan-out for all 7 approved multi-channel events
    if (parsed.channel === NOTIFICATION_CHANNELS.IN_APP) {
      if (recipientUserId && MULTI_CHANNEL_TEMPLATE_KEYS.has(parsed.templateKey)) {
        const contact = await deps.workerRepo.findUserContacts(recipientUserId);
        if (contact) {
          const referenceCode = extractRefCode(parsed.variables, parsed.message);
          const name = contact.fullName || parsed.variables.name || 'Customer';

          if (contact.email) {
            const emailTpl = await deps.workerRepo.findLatestApprovedTemplate(
              parsed.templateKey,
              'EMAIL'
            );
            if (emailTpl) {
              const emailKey = buildNotificationIdempotencyKey(
                event.eventId,
                'EMAIL',
                parsed.templateKey
              );
              const emailVars = resolveChannelVariables({
                channel: 'EMAIL',
                templateKey: parsed.templateKey,
                variables: buildOrderedTemplateVars(parsed.templateKey, name, referenceCode, 'EMAIL'),
                template: emailTpl,
              });
              const emailRes = await deps.messageService.send({
                channel: 'EMAIL',
                to: contact.email,
                templateKey: parsed.templateKey,
                externalTemplateId: emailTpl.externalTemplateId ?? undefined,
                variables: emailVars,
                priority: 'NORMAL',
                userId: recipientUserId,
                idempotencyKey: emailKey,
              });
              if (emailRes.delivery) {
                await deps.workerRepo.recordDeliveryAttempt({
                  idempotencyKey: emailKey,
                  eventId: event.eventId,
                  recipientUserId,
                  templateKey: parsed.templateKey,
                  channel: 'EMAIL',
                  provider: emailRes.delivery.provider,
                  providerMessageId: emailRes.delivery.providerMessageId,
                  status: emailRes.delivery.status,
                });
              }
            }
          }

          if (contact.mobile) {
            const waTpl = await deps.workerRepo.findLatestApprovedTemplate(
              parsed.templateKey,
              'WHATSAPP'
            );
            if (waTpl) {
              const waKey = buildNotificationIdempotencyKey(
                event.eventId,
                'WHATSAPP',
                parsed.templateKey
              );
              const waVars = buildOrderedTemplateVars(
                parsed.templateKey,
                name,
                referenceCode,
                'WHATSAPP'
              );
              const waRes = await deps.messageService.send({
                channel: 'WHATSAPP',
                to: contact.mobile,
                templateKey: parsed.templateKey,
                externalTemplateId: waTpl.externalTemplateId ?? undefined,
                variables: waVars,
                priority: 'NORMAL',
                userId: recipientUserId,
                idempotencyKey: waKey,
              });
              if (waRes.delivery) {
                await deps.workerRepo.recordDeliveryAttempt({
                  idempotencyKey: waKey,
                  eventId: event.eventId,
                  recipientUserId,
                  templateKey: parsed.templateKey,
                  channel: 'WHATSAPP',
                  provider: waRes.delivery.provider,
                  providerMessageId: waRes.delivery.providerMessageId,
                  status: waRes.delivery.status,
                });
              }
            }
          }
        }
      }
      return;
    }

    if (!parsed.recipientContact) {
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
