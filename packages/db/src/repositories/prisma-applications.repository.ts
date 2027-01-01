import {
  ApplicationStatus as DbApplicationStatus,
  DocumentStatus as DbDocumentStatus,
} from '@prisma/client';
import {
  maskEmail,
  type ApplicationStatus,
  type DocumentStatus,
} from '@utkarsh/contracts';
import type {
  ApplicationDetailRecord,
  ApplicationRecord,
  ApplicationRepositoryPort,
  ApplicationStepRecord,
  ProductFormDefinition,
  TransactionContext,
} from '@utkarsh/domain';
import { Prisma, type PrismaClient, getPrismaExecutor } from '../client.js';

const APP_STATUS_TO_DB: Record<ApplicationStatus, DbApplicationStatus> = {
  DRAFT: DbApplicationStatus.DRAFT,
  SUBMITTED: DbApplicationStatus.SUBMITTED,
  INTAKE_REVIEW: DbApplicationStatus.UNDER_REVIEW,
  DOCUMENTS_REQUIRED: DbApplicationStatus.DOCS_REQUIRED,
  READY_FOR_AUTHORIZED_LENDER: DbApplicationStatus.UNDER_REVIEW,
  SENT_TO_LENDER: DbApplicationStatus.UNDER_REVIEW,
  UNDER_LENDER_REVIEW: DbApplicationStatus.UNDER_REVIEW,
  LENDER_DECISION_RECORDED: DbApplicationStatus.UNDER_REVIEW,
  LENDER_CONFIRMED_APPROVED: DbApplicationStatus.APPROVED,
  LENDER_CONFIRMED_DECLINED: DbApplicationStatus.REJECTED,
  LENDER_CONFIRMED_OTHER: DbApplicationStatus.REJECTED,
  WITHDRAWN: DbApplicationStatus.WITHDRAWN,
  CLOSED: DbApplicationStatus.CLOSED,
};

const DB_STATUS_TO_APP: Record<DbApplicationStatus, ApplicationStatus> = {
  [DbApplicationStatus.DRAFT]: 'DRAFT',
  [DbApplicationStatus.SUBMITTED]: 'SUBMITTED',
  [DbApplicationStatus.UNDER_REVIEW]: 'INTAKE_REVIEW',
  [DbApplicationStatus.DOCS_REQUIRED]: 'DOCUMENTS_REQUIRED',
  [DbApplicationStatus.APPROVED]: 'LENDER_CONFIRMED_APPROVED',
  [DbApplicationStatus.REJECTED]: 'LENDER_CONFIRMED_DECLINED',
  [DbApplicationStatus.WITHDRAWN]: 'WITHDRAWN',
  [DbApplicationStatus.CLOSED]: 'CLOSED',
};

const DOC_STATUS_TO_DB: Record<DocumentStatus, DbDocumentStatus> = {
  NOT_REQUESTED: DbDocumentStatus.REQUESTED,
  REQUESTED: DbDocumentStatus.REQUESTED,
  UPLOAD_PENDING: DbDocumentStatus.UPLOADED,
  QUARANTINED: DbDocumentStatus.UPLOADED,
  AVAILABLE_FOR_REVIEW: DbDocumentStatus.UPLOADED,
  VERIFIED: DbDocumentStatus.VERIFIED,
  REJECTED: DbDocumentStatus.REJECTED,
  REPLACEMENT_REQUIRED: DbDocumentStatus.REQUESTED,
  EXPIRED: DbDocumentStatus.REJECTED,
  DELETED: DbDocumentStatus.REJECTED,
  LENDER_MANAGED: DbDocumentStatus.REQUESTED,
};

export type PrismaApplicationsRepository = ApplicationRepositoryPort;

export function PrismaApplicationsRepository(prisma: PrismaClient): ApplicationRepositoryPort {
  async function hydrateApps(
    rows: Array<{
      id: string;
      ref: string;
      userId: string;
      leadId: string | null;
      productSlug: string;
      requestedAmountPaise: bigint;
      tenureMonths: number | null;
      isDraft: boolean;
      currentStep: number;
      status: DbApplicationStatus;
      data: Prisma.JsonValue;
      assignedStaffId: string | null;
      submittedAt: Date | null;
      createdAt: Date;
      updatedAt: Date;
      version: number;
    }>,
    tx?: TransactionContext
  ): Promise<ApplicationRecord[]> {
    if (rows.length === 0) return [];
    const db = getPrismaExecutor(prisma, tx);
    const userIds = Array.from(
      new Set([
        ...rows.map((r) => r.userId),
        ...rows.map((r) => r.assignedStaffId).filter((x): x is string => Boolean(x)),
      ])
    );
    const rawKeys = Array.from(new Set(rows.map((r) => r.productSlug)));
    const uuidKeys = rawKeys.filter((k) =>
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(k)
    );
    const [users, products] = await Promise.all([
      db.user.findMany({ where: { id: { in: userIds } } }),
      db.loanProduct.findMany({
        where: {
          OR: [
            { slug: { in: rawKeys } },
            ...(uuidKeys.length > 0 ? [{ id: { in: uuidKeys } }] : []),
          ],
        },
      }),
    ]);
    const userMap = new Map(users.map((u) => [u.id, u]));
    const prodMap = new Map<string, (typeof products)[number]>();
    for (const p of products) {
      prodMap.set(p.slug, p);
      prodMap.set(p.id, p);
    }

    return rows.map((r) => {
      const cust = userMap.get(r.userId);
      const staff = r.assignedStaffId ? userMap.get(r.assignedStaffId) : undefined;
      const prod = prodMap.get(r.productSlug);
      const pct = r.isDraft ? Math.min(95, Math.round((r.currentStep / 6) * 100)) : 100;
      return {
        id: r.id,
        referenceCode: r.ref,
        customerId: r.userId,
        customerName: cust?.fullName ?? 'Applicant',
        customerMobileMasked: cust?.mobile ?? '',
        customerEmailMasked: cust?.email ? maskEmail(cust.email) : null,
        leadId: r.leadId,
        productId: prod?.id ?? r.productSlug,
        productSlug: prod?.slug ?? r.productSlug,
        productTitle: prod?.title ?? 'Loan',
        productVersionId: prod?.id ?? r.productSlug,
        formVersionId: prod?.id ?? r.productSlug,
        requestedAmountPaise: Number(r.requestedAmountPaise),
        requestedTenureMonths: r.tenureMonths,
        status: DB_STATUS_TO_APP[r.status],
        completenessPercent: pct,
        assignedStaffId: r.assignedStaffId,
        assignedStaffName: staff?.fullName ?? null,
        submittedAt: r.submittedAt ? r.submittedAt.toISOString() : null,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
        version: r.version,
      };
    });
  }

  return ({
    async getProductFormBySlugOrId(
      slugOrId: string,
      tx?: TransactionContext
    ): Promise<ProductFormDefinition | null> {
      const db = getPrismaExecutor(prisma, tx);
      const p = await db.loanProduct.findFirst({
        where: /^[0-9a-f-]{36}$/i.test(slugOrId) ? { id: slugOrId } : { slug: slugOrId },
      });
      if (!p) return null;
      const schema = (p.formSchema as Record<string, unknown>) ?? {};
      const steps = Array.isArray(schema.steps)
        ? (schema.steps as unknown[])
        : [
            { key: 'loan_request', title: 'Loan Request', required: true },
            { key: 'personal_contact', title: 'Personal & Contact Details', required: true },
            { key: 'address_geography', title: 'Address & Geography', required: true },
            { key: 'employment_financial', title: 'Employment & Financial Details', required: true },
            { key: 'review_consent', title: 'Review, Consent & Submit', required: true },
          ];
      return {
        productId: p.id,
        productSlug: p.slug,
        productTitle: p.title,
        productVersionId: p.id,
        formVersionId: p.id,
        formVersionNumber: 1,
        minAmountPaise: Number(p.minAmountPaise),
        maxAmountPaise: Number(p.maxAmountPaise),
        minTenureMonths: p.minTenureMonths,
        maxTenureMonths: p.maxTenureMonths,
        rateSummary: p.rateSummary,
        aprSummary: p.rateSummary,
        processingFeeSummary: 'Zero intermediary fee',
        minCibilLabel: '650+ CIBIL Score',
        stepsSchema: { steps },
        documentRequirements: [],
      } as unknown as ProductFormDefinition;
    },

    async createDraftApplication(input: any, tx: any): Promise<ApplicationRecord> {
      const db = getPrismaExecutor(prisma, tx);
      const ref = `UTK-APP-${new Date().getUTCFullYear()}-${String(Date.now()).slice(-6)}`;
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        input.productId
      );
      const prod = await db.loanProduct.findFirst({
        where: isUuid ? { id: input.productId } : { slug: input.productId },
        select: { slug: true },
      });
      const created = await db.application.create({
        data: {
          ref,
          userId: input.customerId,
          leadId: input.leadId ?? null,
          productSlug: prod?.slug ?? input.productId,
          requestedAmountPaise: BigInt(input.requestedAmountPaise),
          tenureMonths: input.requestedTenureMonths ?? null,
          isDraft: true,
          currentStep: 1,
          status: 'DRAFT',
          data: {},
        },
      });
      return (await hydrateApps([created], tx))[0]!;
    },

    async findById(applicationId: string, tx?: TransactionContext): Promise<ApplicationRecord | null> {
      const db = getPrismaExecutor(prisma, tx);
      const row = await db.application.findUnique({ where: { id: applicationId } });
      return row ? (await hydrateApps([row], tx))[0]! : null;
    },

    async listApplications(filter: any) {
      const where: Prisma.ApplicationWhereInput = {
        ...(filter.customerId ? { userId: filter.customerId } : {}),
        ...(filter.status ? { status: APP_STATUS_TO_DB[filter.status as ApplicationStatus] } : {}),
        ...(filter.assignedStaffId ? { assignedStaffId: filter.assignedStaffId } : {}),
        ...(filter.search ? { ref: { contains: filter.search, mode: 'insensitive' } } : {}),
      };
      const [total, rows] = await Promise.all([
        prisma.application.count({ where }),
        prisma.application.findMany({
          where,
          orderBy: { updatedAt: 'desc' },
          take: filter.limit,
          skip: filter.offset,
        }),
      ]);
      return { total, items: await hydrateApps(rows) };
    },

    async listSteps(applicationId: string, tx?: TransactionContext): Promise<ApplicationStepRecord[]> {
      const db = getPrismaExecutor(prisma, tx);
      const app = await db.application.findUnique({ where: { id: applicationId } });
      if (!app) return [];
      const data = (app.data as Record<string, Record<string, unknown>>) ?? {};
      return Object.entries(data).map(([stepKey, payload]) => ({
        id: `${applicationId}:${stepKey}`,
        applicationId,
        stepKey,
        payload: payload ?? {},
        isComplete: true,
        updatedAt: app.updatedAt.toISOString(),
        version: app.version,
      }));
    },

    async upsertStep(input: any, tx: any) {
      const db = getPrismaExecutor(prisma, tx);
      const existing = await db.application.findUnique({ where: { id: input.applicationId } });
      if (!existing || existing.version !== input.expectedAppVersion) return null;
      const nextData = {
        ...((existing.data as Record<string, unknown>) ?? {}),
        [input.stepKey]: input.payload,
      };
      const updated = await db.application.update({
        where: { id: input.applicationId },
        data: {
          data: nextData as Prisma.InputJsonValue,
          currentStep: Math.max(existing.currentStep, Math.ceil((input.completenessPercent / 100) * 6)),
          ...(input.requestedAmountPaise !== undefined
            ? { requestedAmountPaise: BigInt(input.requestedAmountPaise) }
            : {}),
          ...(input.requestedTenureMonths !== undefined
            ? { tenureMonths: input.requestedTenureMonths }
            : {}),
          version: { increment: 1 },
        },
      });
      const application = (await hydrateApps([updated], tx))[0]!;
      return {
        application,
        step: {
          id: `${input.applicationId}:${input.stepKey}`,
          applicationId: input.applicationId,
          stepKey: input.stepKey,
          payload: input.payload,
          isComplete: input.isComplete,
          updatedAt: updated.updatedAt.toISOString(),
          version: updated.version,
        },
      };
    },

    async submitApplication(input: any, tx: any) {
      const db = getPrismaExecutor(prisma, tx);
      const existing = await db.application.findUnique({ where: { id: input.applicationId } });
      if (!existing || existing.version !== input.expectedVersion) return null;

      let assignedStaffId = existing.assignedStaffId ?? null;
      if (!assignedStaffId) {
        const availableProfiles = await db.staffProfile.findMany({
          where: { isActive: true, availability: 'AVAILABLE' },
          select: { userId: true },
        });
        if (availableProfiles.length > 0) {
          const staffUsers = await db.user.findMany({
            where: { id: { in: availableProfiles.map((p) => p.userId) } },
            select: { id: true, role: true },
          });
          const nonAdminIds = staffUsers
            .filter((u) => u.role !== 'SUPER_ADMIN' && u.role !== 'ADMIN')
            .map((u) => u.id);
          const candidateIds = nonAdminIds.length > 0 ? nonAdminIds : staffUsers.map((u) => u.id);
          if (candidateIds.length > 0) {
            const loadRows = await db.application.groupBy({
              by: ['assignedStaffId'],
              where: {
                assignedStaffId: { in: candidateIds },
                status: { notIn: ['CLOSED', 'WITHDRAWN', 'REJECTED'] },
              },
              _count: { _all: true },
            });
            const loadMap = new Map<string, number>();
            for (const row of loadRows) {
              if (row.assignedStaffId) loadMap.set(row.assignedStaffId, row._count._all);
            }
            assignedStaffId = [...candidateIds].sort(
              (a, b) => (loadMap.get(a) ?? 0) - (loadMap.get(b) ?? 0)
            )[0]!;
          }
        }
      }

      const updated = await db.application.update({
        where: { id: input.applicationId },
        data: {
          isDraft: false,
          status: 'SUBMITTED',
          submittedAt: new Date(),
          ...(assignedStaffId ? { assignedStaffId } : {}),
          data: {
            ...((existing.data as Record<string, unknown>) ?? {}),
            _submissionSnapshot: input.snapshot,
            _consentSnapshot: input.consentSnapshot,
          } as Prisma.InputJsonValue,
          version: { increment: 1 },
        },
      });
      await db.entityEvent.create({
        data: {
          entityType: 'APPLICATION',
          entityId: input.applicationId,
          eventKind: 'SUBMITTED',
          visibility: 'CUSTOMER',
          actorId: input.submittedByUserId,
          message: 'Application submitted successfully.',
        },
      });
      if (assignedStaffId && !existing.assignedStaffId) {
        await db.entityEvent.create({
          data: {
            entityType: 'APPLICATION',
            entityId: input.applicationId,
            eventKind: 'AUTO_ASSIGNED',
            visibility: 'INTERNAL',
            actorId: input.submittedByUserId,
            message: `Auto-assigned to staff member (${assignedStaffId}).`,
          },
        });
        await db.outboxEvent.create({
          data: {
            eventType: 'notification.requested.v1',
            payload: {
              userId: assignedStaffId,
              channel: 'IN_APP',
              templateKey: 'LEAD_ASSIGNED',
              title: 'New Application Assigned',
              body: `Application ${updated.ref} has been assigned to you for review.`,
              referenceCode: updated.ref,
            },
          },
        });
      }
      return (await hydrateApps([updated], tx))[0]!;
    },

    async transitionStatus(input: any, tx: any) {
      const db = getPrismaExecutor(prisma, tx);
      const updated = await db.application.update({
        where: { id: input.applicationId },
        data: {
          status: APP_STATUS_TO_DB[input.toStatus as ApplicationStatus],
          isDraft: input.toStatus === 'DRAFT',
          version: { increment: 1 },
        },
      });
      await db.entityEvent.create({
        data: {
          entityType: 'APPLICATION',
          entityId: input.applicationId,
          eventKind: 'STATUS',
          visibility: 'CUSTOMER',
          actorId: input.actorUserId ?? null,
          message: input.customerSafeNote ?? input.reason ?? null,
          meta: { fromStatus: input.fromStatus, toStatus: input.toStatus } as Prisma.InputJsonValue,
        },
      });
      return (await hydrateApps([updated], tx))[0]!;
    },

    async getApplicationDetail(
      applicationId: string,
      includeInternalNotes: boolean,
      tx?: TransactionContext
    ): Promise<ApplicationDetailRecord | null> {
      const app = await this.findById(applicationId, tx);
      if (!app) return null;
      const db = getPrismaExecutor(prisma, tx);
      const [steps, events, docs, rawApp] = await Promise.all([
        this.listSteps(applicationId, tx),
        db.entityEvent.findMany({
          where: {
            entityType: 'APPLICATION',
            entityId: applicationId,
            ...(includeInternalNotes ? {} : { visibility: 'CUSTOMER' }),
          },
          orderBy: { createdAt: 'asc' },
        }),
        db.document.findMany({ where: { applicationId } }),
        db.application.findUnique({ where: { id: applicationId } }),
      ]);

      return {
        ...app,
        steps,
        timeline: events
          .filter((e) => e.eventKind === 'STATUS' || e.eventKind === 'SUBMITTED')
          .map((e) => {
            const m = (e.meta as Record<string, unknown>) ?? {};
            return {
              id: e.id,
              fromStatus: typeof m.fromStatus === 'string' ? m.fromStatus : null,
              toStatus: typeof m.toStatus === 'string' ? m.toStatus : app.status,
              customerSafeNote: e.message,
              actorName: null,
              createdAt: e.createdAt.toISOString(),
            };
          }),
        infoRequests: events
          .filter((e) => e.eventKind === 'INFO_REQUEST')
          .map((e) => {
            const m = (e.meta as Record<string, unknown>) ?? {};
            return {
              id: e.id,
              requestType: String(m.requestType ?? 'GENERAL'),
              messageToCustomer: e.message ?? '',
              status: String(m.status ?? 'OPEN'),
              customerResponse: typeof m.customerResponse === 'string' ? m.customerResponse : null,
              respondedAt: typeof m.respondedAt === 'string' ? m.respondedAt : null,
              createdAt: e.createdAt.toISOString(),
            };
          }),
        internalNotes: includeInternalNotes
          ? events
              .filter((e) => e.eventKind === 'NOTE')
              .map((e) => ({
                id: e.id,
                visibility: e.visibility === 'INTERNAL' ? 'INTERNAL_ONLY' : 'CUSTOMER_SAFE',
                body: e.message ?? '',
                authorName: null,
                createdAt: e.createdAt.toISOString(),
              }))
          : [],
        documents: docs.map((d) => ({
          id: d.id,
          requirementCode: d.docType,
          documentCategory: d.docType,
          originalFilename: d.s3Key ? d.s3Key.split('/').pop() ?? d.docType : d.docType,
          mimeType: d.mimeType,
          sizeBytes: null,
          status: d.status as unknown as DocumentStatus,
          scanStatus: 'CLEAN',
          rejectionReasonSafe: d.reviewNote,
          lenderManaged: false,
          createdAt: d.createdAt.toISOString(),
          updatedAt: d.createdAt.toISOString(),
        })) as any,
        submissionCount: rawApp?.submittedAt ? 1 : 0,
        lenderOutcome: rawApp?.decidedAt
          ? {
              outcome: rawApp.status === 'APPROVED' ? 'APPROVED' : 'DECLINED',
              evidenceReference: rawApp.decisionNote ?? 'ADMIN_DIRECT',
              sanctionAmountPaise: rawApp.decisionAmountPaise
                ? Number(rawApp.decisionAmountPaise)
                : null,
              remarksSafe: rawApp.decisionNote,
              recordedAt: rawApp.decidedAt.toISOString(),
            }
          : null,
      };
    },

    async addNote(input: any, tx: any) {
      const db = getPrismaExecutor(prisma, tx);
      const ev = await db.entityEvent.create({
        data: {
          entityType: 'APPLICATION',
          entityId: input.applicationId,
          eventKind: 'NOTE',
          visibility: input.visibility === 'CUSTOMER_SAFE' ? 'CUSTOMER' : 'INTERNAL',
          actorId: input.authorUserId,
          message: input.body,
        },
      });
      return { id: ev.id };
    },

    async createInfoRequest(input: any, tx: any) {
      const db = getPrismaExecutor(prisma, tx);
      const ev = await db.entityEvent.create({
        data: {
          entityType: 'APPLICATION',
          entityId: input.applicationId,
          eventKind: 'INFO_REQUEST',
          visibility: 'CUSTOMER',
          actorId: input.requestedByUserId,
          message: input.messageToCustomer,
          meta: { requestType: input.requestType, status: 'OPEN' } as Prisma.InputJsonValue,
        },
      });
      return { id: ev.id };
    },

    async respondInfoRequest(input: any, tx: any): Promise<boolean> {
      const db = getPrismaExecutor(prisma, tx);
      const ev = await db.entityEvent.findUnique({ where: { id: input.requestId } });
      if (!ev) return false;
      await db.entityEvent.update({
        where: { id: input.requestId },
        data: {
          meta: {
            ...((ev.meta as Record<string, unknown>) ?? {}),
            status: 'CUSTOMER_RESPONDED',
            customerResponse: input.customerResponse,
            respondedAt: new Date().toISOString(),
          } as Prisma.InputJsonValue,
        },
      });
      return true;
    },

    async seedInitialDocumentPlaceholders(): Promise<void> {},

    async findDocumentById(docId: string, tx?: TransactionContext) {
      const db = getPrismaExecutor(prisma, tx);
      const d = await db.document.findUnique({ where: { id: docId } });
      if (!d) return null;
      const app = await db.application.findUnique({
        where: { id: d.applicationId },
        select: { userId: true },
      });
      return {
        id: d.id,
        applicationId: d.applicationId,
        customerId: app?.userId ?? '',
        version: 1,
        requirementCode: d.docType,
        documentCategory: d.docType,
        objectKey: d.s3Key,
        mimeType: d.mimeType,
        status: d.status as unknown as DocumentStatus,
        lenderManaged: false,
      };
    },

    async createOrUpdateDocumentUploadIntent(input: any, tx: any) {
      const db = getPrismaExecutor(prisma, tx);
      const existing = await db.document.findFirst({
        where: { applicationId: input.applicationId, docType: input.requirementCode },
      });
      if (existing) {
        const updated = await db.document.update({
          where: { id: existing.id },
          data: {
            s3Key: input.objectKey,
            mimeType: input.mimeType,
            status: 'REQUESTED',
            reviewNote: null,
          },
        });
        return { id: updated.id };
      }
      const created = await db.document.create({
        data: {
          applicationId: input.applicationId,
          docType: input.requirementCode,
          s3Key: input.objectKey,
          mimeType: input.mimeType,
          status: 'REQUESTED',
        },
      });
      return { id: created.id };
    },

    async confirmDocumentUpload(input: any, tx: any): Promise<void> {
      const db = getPrismaExecutor(prisma, tx);
      await db.document.update({
        where: { id: input.docId },
        data: { status: DOC_STATUS_TO_DB[input.nextStatus as DocumentStatus] },
      });
    },

    async reviewDocument(input: any, tx: any): Promise<void> {
      const db = getPrismaExecutor(prisma, tx);
      await db.document.update({
        where: { id: input.docId },
        data: {
          status: DOC_STATUS_TO_DB[input.toStatus as DocumentStatus],
          reviewNote: input.reasonSafe ?? null,
          reviewedBy: input.reviewerUserId,
          reviewedAt: new Date(),
        },
      });
    },

    async recordDocumentAccessLog(input: any, tx: any): Promise<void> {
      const db = getPrismaExecutor(prisma, tx);
      await db.entityEvent.create({
        data: {
          entityType: 'DOCUMENT',
          entityId: input.documentId,
          eventKind: input.action,
          visibility: 'INTERNAL',
          actorId: input.actorUserId,
        },
      });
    },

    async listDocumentsForAdmin(filter: any) {
      const where: Prisma.DocumentWhereInput = {
        ...(filter.status ? { status: DOC_STATUS_TO_DB[filter.status as DocumentStatus] } : {}),
      };
      const [total, rows] = await Promise.all([
        prisma.document.count({ where }),
        prisma.document.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          take: filter.limit,
          skip: filter.offset,
        }),
      ]);
      const appIds = Array.from(new Set(rows.map((r) => r.applicationId)));
      const apps = appIds.length
        ? await prisma.application.findMany({
            where: { id: { in: appIds } },
            select: { id: true, ref: true },
          })
        : [];
      const refMap = new Map(apps.map((a) => [a.id, a.ref]));
      return {
        total,
        items: rows.map((d) => ({
          id: d.id,
          applicationId: d.applicationId,
          applicationReferenceCode: refMap.get(d.applicationId) ?? d.applicationId.slice(0, 8),
          requirementCode: d.docType,
          documentCategory: d.docType,
          originalFilename: d.s3Key ? d.s3Key.split('/').pop() ?? d.docType : d.docType,
          mimeType: d.mimeType,
          status: d.status as unknown as DocumentStatus,
          scanStatus: 'CLEAN',
          lenderManaged: false,
          createdAt: d.createdAt.toISOString(),
          updatedAt: d.createdAt.toISOString(),
        })) as any,
      };
    },

    async createLenderHandoffPlaceholder(input: any, tx: any) {
      const db = getPrismaExecutor(prisma, tx);
      const ev = await db.entityEvent.create({
        data: {
          entityType: 'APPLICATION',
          entityId: input.applicationId,
          eventKind: 'HANDOFF_NOTE',
          visibility: 'INTERNAL',
          actorId: input.handedOffByUserId,
          message: `Admin decision workflow (${input.lenderName})`,
          meta: input.metadata as Prisma.InputJsonValue,
        },
      });
      return { id: ev.id };
    },

    async saveBankDetails(input: any, tx: any): Promise<void> {
      const db = getPrismaExecutor(prisma, tx);
      const existing = await db.application.findUnique({ where: { id: input.applicationId } });
      if (!existing) return;
      const currentData = ((existing.data as Record<string, unknown>) ?? {});
      await db.application.update({
        where: { id: input.applicationId },
        data: {
          data: {
            ...currentData,
            bank_details: input.bankDetails,
          } as Prisma.InputJsonValue,
          version: { increment: 1 },
        },
      });
      await db.entityEvent.create({
        data: {
          entityType: 'APPLICATION',
          entityId: input.applicationId,
          eventKind: 'BANK_DETAILS',
          visibility: 'CUSTOMER',
          actorId: input.submittedByUserId,
          message: `Bank details submitted (${input.bankDetails.bankName} • IFSC ${input.bankDetails.ifscCode}).`,
        },
      });
    },

    async listLocationsStates() {
      const rows = await prisma.location.findMany({
        where: { isServiceable: true },
        distinct: ['stateCode'],
        select: { stateCode: true, stateName: true },
        orderBy: { stateName: 'asc' },
      });
      return rows.map((r) => ({ code: r.stateCode, name: r.stateName }));
    },

    async listLocationDistricts(stateCode: string) {
      const rows = await prisma.location.findMany({
        where: { stateCode },
        distinct: ['district'],
        select: { district: true },
        orderBy: { district: 'asc' },
      });
      return rows.map((r) => ({ id: r.district, name: r.district }));
    },

    async listLocationCities(districtId: string) {
      const rows = await prisma.location.findMany({
        where: { district: districtId },
        distinct: ['city'],
        select: { city: true },
        orderBy: { city: 'asc' },
      });
      return rows.map((r) => ({ id: r.city, name: r.city }));
    },

    async searchPincodes(search: string) {
      const rows = await prisma.location.findMany({
        where: { pincode: { startsWith: search } },
        take: 20,
      });
      return rows.map((r) => ({
        pincode: r.pincode,
        areaName: r.areaName,
        cityName: r.city,
        districtName: r.district,
        stateCode: r.stateCode,
        stateName: r.stateName,
      }));
    },
  } as any) as ApplicationRepositoryPort;
}
