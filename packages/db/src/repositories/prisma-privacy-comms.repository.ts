import crypto from 'node:crypto';
import type {
  CommunicationTemplateRecord,
  ConsentVersionItem,
  DeliveryAttemptRecord,
  PrivacyCommsRepositoryPort,
  PrivacyRequestRecord,
  PrivacyRequestStatus,
  PrivacyRequestType,
  TransactionContext,
} from '@utkarsh/domain';
import { Prisma, type PrismaClient, getPrismaExecutor } from '../client.js';

export type PrismaPrivacyCommsRepository = PrivacyCommsRepositoryPort;

export function PrismaPrivacyCommsRepository(prisma: PrismaClient): PrivacyCommsRepositoryPort {
  return {
    async getCustomerProfileByUserId(userId: string, tx?: TransactionContext) {
      const db = getPrismaExecutor(prisma, tx);
      const u = await db.user.findUnique({ where: { id: userId } });
      if (!u) return null;
      return {
        customerId: u.id,
        fullName: u.fullName,
        marketingOptIn: false,
        preferredLanguage: u.language,
      };
    },

    async listCustomerConsents(customerId: string): Promise<ConsentVersionItem[]> {
      const rows = await prisma.systemConfig.findMany({
        where: { category: 'CONSENT_VERSION' },
        orderBy: { key: 'asc' },
      });
      const events = await prisma.entityEvent.findMany({
        where: { entityType: 'CONSENT', entityId: customerId },
        orderBy: { createdAt: 'desc' },
      });

      return rows.map((r) => {
        const v = (r.value as Record<string, unknown>) ?? {};
        const latest = events.find((e) => e.eventKind === r.key);
        const meta = (latest?.meta as Record<string, unknown>) ?? {};
        return {
          purpose: r.key,
          versionTag: typeof v.versionTag === 'string' ? v.versionTag : 'v1.0',
          title: typeof v.title === 'string' ? v.title : r.key,
          contentSummary: typeof v.contentSummary === 'string' ? v.contentSummary : '',
          granted: Boolean(meta.granted),
          grantedAt: latest && meta.granted ? latest.createdAt.toISOString() : null,
          revokedAt: latest && !meta.granted ? latest.createdAt.toISOString() : null,
        };
      });
    },

    async recordConsentAction(
      input: {
        customerId: string;
        purpose: string;
        granted: boolean;
        source: string;
        ipAddress?: string | null;
        reason?: string | null;
      },
      tx: TransactionContext
    ): Promise<void> {
      const db = getPrismaExecutor(prisma, tx);
      await db.entityEvent.create({
        data: {
          entityType: 'CONSENT',
          entityId: input.customerId,
          eventKind: input.purpose,
          visibility: 'CUSTOMER',
          actorId: input.customerId,
          message: input.reason ?? null,
          meta: {
            granted: input.granted,
            source: input.source,
            ipAddress: input.ipAddress ?? null,
          } as Prisma.InputJsonValue,
        },
      });
    },

    async updateCustomerPreferences(
      customerId: string,
      patch: { preferredLanguage?: string; marketingOptIn?: boolean },
      tx: TransactionContext
    ): Promise<void> {
      const db = getPrismaExecutor(prisma, tx);
      if (patch.preferredLanguage !== undefined) {
        await db.user.update({
          where: { id: customerId },
          data: { language: patch.preferredLanguage },
        });
      }
    },

    async suppressLinkedLeadMarketing(customerId: string, tx: TransactionContext): Promise<void> {
      const db = getPrismaExecutor(prisma, tx);
      await db.entityEvent.create({
        data: {
          entityType: 'CONSENT',
          entityId: customerId,
          eventKind: 'MARKETING_SUPPRESSED',
          visibility: 'INTERNAL',
          actorId: customerId,
          message: 'Marketing opt-out applied',
        },
      });
    },

    async createPrivacyRequest(
      input: {
        customerId: string;
        requestType: PrivacyRequestType;
        details: string;
      },
      tx: TransactionContext
    ): Promise<PrivacyRequestRecord> {
      const db = getPrismaExecutor(prisma, tx);
      const id = crypto.randomUUID();
      const ref = `UTK-PRV-${new Date().getUTCFullYear()}-${String(Date.now()).slice(-6)}`;
      const now = new Date().toISOString();
      const rec: PrivacyRequestRecord = {
        id,
        referenceCode: ref,
        customerId: input.customerId,
        requestType: input.requestType,
        status: 'SUBMITTED',
        details: input.details,
        resolutionNote: null,
        resolvedByUserId: null,
        createdAt: now,
        updatedAt: now,
      };
      await db.systemConfig.create({
        data: {
          category: 'PRIVACY_REQUEST',
          key: id,
          isEnabled: true,
          value: rec as unknown as Prisma.InputJsonValue,
        },
      });
      return rec;
    },

    async listPrivacyRequests(filter: {
      customerId?: string;
      status?: PrivacyRequestStatus;
      limit: number;
      offset: number;
    }): Promise<{ items: PrivacyRequestRecord[]; total: number }> {
      const rows = await prisma.systemConfig.findMany({
        where: { category: 'PRIVACY_REQUEST' },
        orderBy: { updatedAt: 'desc' },
      });
      const all = rows
        .map((r) => r.value as unknown as PrivacyRequestRecord)
        .filter((r) => {
          if (filter.customerId && r.customerId !== filter.customerId) return false;
          if (filter.status && r.status !== filter.status) return false;
          return true;
        });
      return {
        items: all.slice(filter.offset, filter.offset + filter.limit),
        total: all.length,
      };
    },

    async findPrivacyRequestById(id: string, tx?: TransactionContext): Promise<PrivacyRequestRecord | null> {
      const db = getPrismaExecutor(prisma, tx);
      const row = await db.systemConfig.findUnique({
        where: { category_key: { category: 'PRIVACY_REQUEST', key: id } },
      });
      return row?.value ? (row.value as unknown as PrivacyRequestRecord) : null;
    },

    async updatePrivacyRequest(
      id: string,
      patch: { status: PrivacyRequestStatus; resolutionNote: string; resolvedByUserId: string },
      tx: TransactionContext
    ): Promise<PrivacyRequestRecord | null> {
      const existing = await this.findPrivacyRequestById(id, tx);
      if (!existing) return null;
      const updated: PrivacyRequestRecord = {
        ...existing,
        status: patch.status,
        resolutionNote: patch.resolutionNote,
        resolvedByUserId: patch.resolvedByUserId,
        updatedAt: new Date().toISOString(),
      };
      const db = getPrismaExecutor(prisma, tx);
      await db.systemConfig.update({
        where: { category_key: { category: 'PRIVACY_REQUEST', key: id } },
        data: { value: updated as unknown as Prisma.InputJsonValue },
      });
      return updated;
    },

    async listCommunicationTemplates(): Promise<CommunicationTemplateRecord[]> {
      const rows = await prisma.messageTemplate.findMany({
        orderBy: [{ channel: 'asc' }, { templateKey: 'asc' }, { version: 'desc' }],
      });
      return rows.map((r) => ({
        id: r.id,
        templateKey: r.templateKey,
        version: r.version,
        locale: r.locale,
        channel: r.channel as CommunicationTemplateRecord['channel'],
        externalTemplateId: r.externalTemplateId,
        subject: r.subject,
        bodyTemplate: r.bodyTemplate,
        placeholders: r.placeholders,
        status: r.status as CommunicationTemplateRecord['status'],
        createdAt: r.updatedAt.toISOString(),
      }));
    },

    async updateCommunicationTemplate(
      id: string,
      patch: {
        subject?: string | null;
        bodyTemplate?: string;
        externalTemplateId?: string | null;
        status?: 'DRAFT' | 'APPROVED' | 'ARCHIVED';
      },
      tx: TransactionContext
    ): Promise<CommunicationTemplateRecord | null> {
      const db = getPrismaExecutor(prisma, tx);
      const existing = await db.messageTemplate.findUnique({ where: { id } });
      if (!existing) return null;

      const updated = await db.messageTemplate.update({
        where: { id },
        data: {
          ...(patch.subject !== undefined ? { subject: patch.subject } : {}),
          ...(patch.bodyTemplate !== undefined ? { bodyTemplate: patch.bodyTemplate } : {}),
          ...(patch.externalTemplateId !== undefined
            ? { externalTemplateId: patch.externalTemplateId }
            : {}),
          ...(patch.status !== undefined ? { status: patch.status } : {}),
        },
      });
      return {
        id: updated.id,
        templateKey: updated.templateKey,
        version: updated.version,
        locale: updated.locale,
        channel: updated.channel as CommunicationTemplateRecord['channel'],
        externalTemplateId: updated.externalTemplateId,
        subject: updated.subject,
        bodyTemplate: updated.bodyTemplate,
        placeholders: updated.placeholders,
        status: updated.status as CommunicationTemplateRecord['status'],
        createdAt: updated.updatedAt.toISOString(),
      };
    },

    async listDeliveryAttempts(filter: {
      channel?: string;
      status?: string;
      limit: number;
      offset: number;
    }): Promise<{ items: DeliveryAttemptRecord[]; total: number }> {
      const where: Prisma.NotificationWhereInput = {
        ...(filter.channel
          ? { channel: filter.channel as 'SMS' | 'EMAIL' | 'WHATSAPP' | 'IN_APP' }
          : {}),
        ...(filter.status ? { status: filter.status } : {}),
      };
      const [total, rows] = await Promise.all([
        prisma.notification.count({ where }),
        prisma.notification.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          take: filter.limit,
          skip: filter.offset,
        }),
      ]);
      return {
        total,
        items: rows.map((r) => ({
          id: r.id,
          idempotencyKey: r.providerId ?? r.id,
          eventId: r.id,
          templateKey: r.templateKey ?? 'GENERIC',
          channel: r.channel as DeliveryAttemptRecord['channel'],
          provider: r.title ?? 'mock',
          providerMessageId: r.providerId,
          status: r.status,
          attemptsCount: 1,
          lastError: null,
          createdAt: r.createdAt.toISOString(),
        })) as unknown as DeliveryAttemptRecord[],
      };
    },
  };
}
