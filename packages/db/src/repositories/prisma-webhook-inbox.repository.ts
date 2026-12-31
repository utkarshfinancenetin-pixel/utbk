import type { Prisma, PrismaClient } from '../client.js';

export type PrismaWebhookInboxRepository = ReturnType<typeof PrismaWebhookInboxRepository>;

export function PrismaWebhookInboxRepository(prisma: PrismaClient) {
  return {
    async recordReceivedIfNew(
      provider: string,
      externalEventId: string,
      eventType: string,
      sanitizedPayload: Record<string, unknown>
    ): Promise<boolean> {
      const key = `${provider}:${externalEventId}`;
      const existing = await prisma.systemConfig.findUnique({
        where: { category_key: { category: 'WEBHOOK_INBOX', key } },
        select: { key: true },
      });
      if (existing) return false;
      await prisma.systemConfig.create({
        data: {
          category: 'WEBHOOK_INBOX',
          key,
          isEnabled: false,
          value: {
            provider,
            externalEventId,
            eventType,
            status: 'RECEIVED',
            sanitizedPayload,
            receivedAt: new Date().toISOString(),
          } as Prisma.InputJsonValue,
        },
      });
      return true;
    },

    async markProcessed(provider: string, externalEventId: string): Promise<void> {
      const key = `${provider}:${externalEventId}`;
      const existing = await prisma.systemConfig.findUnique({
        where: { category_key: { category: 'WEBHOOK_INBOX', key } },
        select: { value: true },
      });
      const prev =
        existing?.value && typeof existing.value === 'object'
          ? (existing.value as Record<string, unknown>)
          : {};
      await prisma.systemConfig.upsert({
        where: { category_key: { category: 'WEBHOOK_INBOX', key } },
        create: {
          category: 'WEBHOOK_INBOX',
          key,
          isEnabled: true,
          value: { ...prev, provider, externalEventId, status: 'PROCESSED', processedAt: new Date().toISOString() } as Prisma.InputJsonValue,
        },
        update: {
          isEnabled: true,
          value: { ...prev, status: 'PROCESSED', processedAt: new Date().toISOString() } as Prisma.InputJsonValue,
        },
      });
    },
  };
}
