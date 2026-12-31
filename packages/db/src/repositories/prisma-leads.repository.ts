import crypto from 'node:crypto';
import type { LeadStatus } from "@utkarsh/contracts";
type LeadSource = "WEBSITE" | "META_ADS" | "MANUAL" | "CSV_IMPORT";
type LeadDetailDto = Record<string, unknown>;
import type { LeadListFilter, LeadRecord, LeadRepositoryPort, TransactionContext } from '@utkarsh/domain';
import { Prisma, type PrismaClient, getPrismaExecutor } from '../client.js';

function mapLeadRow(r: {
  id: string;
  ref: string;
  source: LeadSource;
  externalId: string | null;
  fullName: string;
  phone: string;
  email: string | null;
  productSlug: string | null;
  requestedAmountPaise: bigint | null;
  stateCode: string | null;
  city: string | null;
  assignedStaffId: string | null;
  status: LeadStatus;
  nextFollowUpAt: Date | null;
  createdAt: Date;
}): LeadRecord {
  return {
    id: r.id,
    referenceCode: r.ref,
    customerId: null,
    fullName: r.fullName,
    phoneE164: r.phone,
    email: r.email,
    productSlug: r.productSlug,
    requestedAmountPaise: r.requestedAmountPaise !== null ? Number(r.requestedAmountPaise) : null,
    stateCode: r.stateCode,
    cityName: r.city,
    languagePreference: 'en',
    source: r.source,
    sourceExternalId: r.externalId,
    campaignId: null,
    adsetId: null,
    adId: null,
    formId: null,
    status: r.status,
    consentOptOut: r.status === 'WITHDRAWN',
    lastContactedAt: null,
    nextFollowUpAt: r.nextFollowUpAt ? r.nextFollowUpAt.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.createdAt.toISOString(),
    version: 1,
  } as unknown as LeadRecord;
}

function mapLeadStatusToDb(s: LeadStatus):
  | 'NEW' | 'QUEUED' | 'ASSIGNED' | 'CONTACT_ATTEMPTED' | 'CONTACTED'
  | 'INTERESTED' | 'CONVERTED' | 'FOLLOW_UP_SCHEDULED'
  | 'CLOSED_NOT_INTERESTED' | 'UNREACHABLE' | 'WITHDRAWN' {
  if (s === 'APPLICATION_STARTED') return 'INTERESTED';
  if (s === 'DUPLICATE_REVIEW') return 'QUEUED';
  return s;
}

export type PrismaLeadsRepository = LeadRepositoryPort;

export function PrismaLeadsRepository(prisma: PrismaClient): LeadRepositoryPort {
  return ({
    async findById(leadId: string, tx?: TransactionContext): Promise<LeadRecord | null> {
      const db = getPrismaExecutor(prisma, tx);
      const r = await db.lead.findUnique({ where: { id: leadId } });
      return r ? mapLeadRow(r) : null;
    },

    async findBySourceExternalId(
      source: string,
      externalId: string,
      tx?: TransactionContext
    ): Promise<LeadRecord | null> {
      const db = getPrismaExecutor(prisma, tx);
      const r = await db.lead.findFirst({
        where: { source: source as LeadSource, externalId },
      });
      return r ? mapLeadRow(r) : null;
    },

    async findRecentDuplicateCandidate(
      phoneE164: string,
      email: string | null,
      tx?: TransactionContext
    ): Promise<LeadRecord | null> {
      const db = getPrismaExecutor(prisma, tx);
      const r = await db.lead.findFirst({
        where: {
          OR: [{ phone: phoneE164 }, ...(email ? [{ email }] : [])],
        },
        orderBy: { createdAt: 'desc' },
      });
      return r ? mapLeadRow(r) : null;
    },

    async insertLead(
      input: {
        referenceCode?: string;
        fullName: string;
        phoneE164: string;
        email?: string | null;
        productSlug?: string | null;
        requestedAmountPaise?: number | null;
        stateCode?: string | null;
        cityName?: string | null;
        source: LeadSource;
        sourceExternalId?: string | null;
        status: LeadStatus;
      },
      tx?: TransactionContext
    ): Promise<LeadRecord> {
      const db = getPrismaExecutor(prisma, tx);
      const ref =
        input.referenceCode ??
        `UTK-LD-${new Date().getUTCFullYear()}-${String(Date.now()).slice(-6)}${Math.floor(Math.random() * 10)}`;
      const created = await db.lead.create({
        data: {
          ref,
          source: input.source,
          externalId: input.sourceExternalId ?? null,
          fullName: input.fullName,
          phone: input.phoneE164,
          email: input.email ?? null,
          productSlug: input.productSlug ?? null,
          requestedAmountPaise:
            input.requestedAmountPaise != null ? BigInt(input.requestedAmountPaise) : null,
          stateCode: input.stateCode ?? null,
          city: input.cityName ?? null,
          status: mapLeadStatusToDb(input.status),
        },
      });
      return mapLeadRow(created);
    },

    async recordSourceEvent(
      input: {
        leadId: string;
        source: string;
        externalEventId?: string | null;
        sanitizedPayload: Record<string, unknown>;
      },
      tx?: TransactionContext
    ): Promise<void> {
      const db = getPrismaExecutor(prisma, tx);
      await db.entityEvent.create({
        data: {
          entityType: 'LEAD',
          entityId: input.leadId,
          eventKind: 'SOURCE_EVENT',
          visibility: 'INTERNAL',
          meta: {
            source: input.source,
            externalEventId: input.externalEventId ?? null,
            payload: input.sanitizedPayload,
          } as Prisma.InputJsonValue,
        },
      });
    },

    async recordConsent(
      input: {
        leadId: string;
        purpose: string;
        granted: boolean;
        source: string;
      },
      tx?: TransactionContext
    ): Promise<void> {
      const db = getPrismaExecutor(prisma, tx);
      await db.entityEvent.create({
        data: {
          entityType: 'LEAD',
          entityId: input.leadId,
          eventKind: 'CONSENT',
          visibility: 'INTERNAL',
          meta: {
            purpose: input.purpose,
            granted: input.granted,
            source: input.source,
          } as Prisma.InputJsonValue,
        },
      });
    },

    async transitionStatus(
      input: {
        leadId: string;
        fromStatus: LeadStatus;
        toStatus: LeadStatus;
        reason?: string | null;
        actorUserId?: string | null;
      },
      tx: TransactionContext
    ): Promise<LeadRecord | null> {
      const db = getPrismaExecutor(prisma, tx);
      const updated = await db.lead.update({
        where: { id: input.leadId },
        data: { status: mapLeadStatusToDb(input.toStatus) },
      });
      await db.entityEvent.create({
        data: {
          entityType: 'LEAD',
          entityId: input.leadId,
          eventKind: 'STATUS',
          visibility: 'INTERNAL',
          actorId: input.actorUserId ?? null,
          message: input.reason ?? null,
          meta: {
            fromStatus: input.fromStatus,
            toStatus: input.toStatus,
          } as Prisma.InputJsonValue,
        },
      });
      return mapLeadRow(updated);
    },

    async listLeads(filter: LeadListFilter): Promise<{ items: LeadRecord[]; total: number }> {
      const where: Prisma.LeadWhereInput = {
        ...(filter.status ? { status: mapLeadStatusToDb(filter.status) } : {}),
        ...(filter.source ? { source: filter.source as LeadSource } : {}),
        ...(filter.stateCode ? { stateCode: filter.stateCode } : {}),
        ...(filter.productSlug ? { productSlug: filter.productSlug } : {}),
        ...(filter.assignedStaffId ? { assignedStaffId: filter.assignedStaffId } : {}),
        ...(filter.search
          ? {
              OR: [
                { fullName: { contains: filter.search, mode: 'insensitive' } },
                { phone: { contains: filter.search } },
                { ref: { contains: filter.search, mode: 'insensitive' } },
              ],
            }
          : {}),
      };

      const [total, rows] = await Promise.all([
        prisma.lead.count({ where }),
        prisma.lead.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          take: filter.limit,
          skip: filter.offset,
        }),
      ]);

      return { total, items: rows.map(mapLeadRow) };
    },

    async getLeadDetail(leadId: string): Promise<LeadDetailDto | null> {
      const lead = await prisma.lead.findUnique({ where: { id: leadId } });
      if (!lead) return null;

      const events = await prisma.entityEvent.findMany({
        where: { entityType: 'LEAD', entityId: leadId },
        orderBy: { createdAt: 'desc' },
      });
      const assignedStaff = lead.assignedStaffId
        ? await prisma.user.findUnique({
            where: { id: lead.assignedStaffId },
            select: { id: true, fullName: true },
          })
        : null;

      return {
        id: lead.id,
        referenceCode: lead.ref,
        customerId: null,
        fullName: lead.fullName,
        phoneMasked: lead.phone,
        email: lead.email,
        productSlug: lead.productSlug,
        requestedAmountPaise:
          lead.requestedAmountPaise !== null ? Number(lead.requestedAmountPaise) : null,
        stateCode: lead.stateCode,
        cityName: lead.city,
        source: lead.source,
        campaignId: null,
        status: lead.status,
        consentContact: true,
        consentMarketing: false,
        consentOptOut: lead.status === 'WITHDRAWN',
        assignedStaffId: assignedStaff?.id ?? null,
        assignedStaffName: assignedStaff?.fullName ?? null,
        nextFollowUpAt: lead.nextFollowUpAt ? lead.nextFollowUpAt.toISOString() : null,
        lastContactedAt: null,
        createdAt: lead.createdAt.toISOString(),
        updatedAt: lead.createdAt.toISOString(),
        phoneRaw: lead.phone,
        contactAttempts: events
          .filter((e) => e.eventKind === 'CONTACT_ATTEMPT')
          .map((e) => {
            const m = (e.meta as Record<string, unknown>) ?? {};
            return {
              id: e.id,
              staffId: e.actorId ?? '',
              staffName: null,
              disposition: String(m.disposition ?? 'REACHED'),
              notes: e.message,
              nextFollowUpAt: typeof m.nextFollowUpAt === 'string' ? m.nextFollowUpAt : null,
              contactedAt: e.createdAt.toISOString(),
            };
          }),
        statusHistory: events
          .filter((e) => e.eventKind === 'STATUS')
          .map((e) => {
            const m = (e.meta as Record<string, unknown>) ?? {};
            return {
              id: e.id,
              fromStatus: typeof m.fromStatus === 'string' ? m.fromStatus : null,
              toStatus: String(m.toStatus ?? lead.status),
              reason: e.message,
              actorName: null,
              createdAt: e.createdAt.toISOString(),
            };
          }),
      };
    },

    async createImportJob(
      input: {
        createdByUserId: string;
        totalRows: number;
        importedCount: number;
        duplicateCount: number;
        failedCount: number;
        errorSummary: unknown[];
      },
      tx?: TransactionContext
    ): Promise<{ id: string }> {
      const db = getPrismaExecutor(prisma, tx);
      const id = crypto.randomUUID();
      await db.systemConfig.create({
        data: {
          category: 'IMPORT_JOB',
          key: id,
          isEnabled: true,
          value: input as unknown as Prisma.InputJsonValue,
        },
      });
      return { id };
    },
  } as any) as LeadRepositoryPort;
}
