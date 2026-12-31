import type { PrismaClient } from '../client.js';

export type PrismaWorkerRepository = ReturnType<typeof PrismaWorkerRepository>;

export function PrismaWorkerRepository(prisma: PrismaClient) {
  return {
    async findCustomerUserId(customerId: string): Promise<string | null> {
      const u = await prisma.user.findUnique({
        where: { id: customerId },
        select: { id: true },
      });
      return u?.id ?? null;
    },

    async findUserContacts(
      userId: string
    ): Promise<{ fullName: string; email: string | null; mobile: string | null } | null> {
      const u = await prisma.user.findUnique({
        where: { id: userId },
        select: { fullName: true, email: true, mobile: true },
      });
      return u ?? null;
    },

    async createInAppNotification(input: {
      userId: string;
      title: string;
      message: string;
      relatedEntityType: string;
      relatedEntityId: string;
      actionUrl: string | null;
    }): Promise<void> {
      await prisma.notification.create({
        data: {
          userId: input.userId,
          channel: 'IN_APP',
          templateKey: input.relatedEntityType,
          title: input.title,
          body: input.message,
          status: 'DELIVERED',
          providerId: input.relatedEntityId,
        },
      });
    },

    async findLatestApprovedTemplate(
      templateKey: string,
      channel: string
    ): Promise<{
      subject: string | null;
      bodyTemplate: string;
      externalTemplateId: string | null;
    } | null> {
      const tpl = await prisma.messageTemplate.findFirst({
        where: {
          templateKey,
          channel: channel as 'SMS' | 'EMAIL' | 'WHATSAPP' | 'IN_APP',
          status: 'APPROVED',
        },
        orderBy: [{ version: 'desc' }, { updatedAt: 'desc' }],
        select: {
          subject: true,
          bodyTemplate: true,
          externalTemplateId: true,
        },
      });
      if (!tpl) return null;
      return {
        subject: tpl.subject ?? null,
        bodyTemplate: tpl.bodyTemplate,
        externalTemplateId: tpl.externalTemplateId ?? null,
      };
    },

    async recordDeliveryAttempt(input: {
      idempotencyKey: string;
      eventId: string;
      recipientUserId: string | null;
      templateKey: string;
      channel: string;
      provider: string;
      providerMessageId: string | null;
      status: string;
    }): Promise<void> {
      await prisma.notification.create({
        data: {
          userId: input.recipientUserId,
          channel:
            input.channel === 'SMS' ||
            input.channel === 'EMAIL' ||
            input.channel === 'WHATSAPP'
              ? input.channel
              : 'IN_APP',
          templateKey: input.templateKey,
          title: input.provider,
          body: `${input.channel}:${input.templateKey}`,
          status: input.status,
          providerId: input.providerMessageId ?? input.idempotencyKey,
        },
      });
    },

    async findLeadForSheetSync(leadId: string): Promise<{
      referenceCode: string;
      fullName: string;
      phoneE164: string;
      email: string | null;
      cityName: string | null;
      productSlug: string | null;
      requestedAmountPaise: number | null;
      source: string;
    } | null> {
      const lead = await prisma.lead.findUnique({
        where: { id: leadId },
      });
      if (!lead) return null;
      return {
        referenceCode: lead.ref,
        fullName: lead.fullName,
        phoneE164: lead.phone,
        email: lead.email,
        cityName: lead.city,
        productSlug: lead.productSlug,
        requestedAmountPaise:
          lead.requestedAmountPaise !== null ? Number(lead.requestedAmountPaise) : null,
        source: lead.source,
      };
    },
  };
}
