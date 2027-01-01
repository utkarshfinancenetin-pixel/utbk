import crypto from 'node:crypto';
import type { PaymentStatus } from '@utkarsh/contracts';
import type {
  AdminCustomerItemDto,
  AdminDashboardAnalyticsDto,
  LenderOutcomeDto,
  PaymentRecordDto,
  PaymentsReportingRepositoryPort,
  ReceiptRecordDto,
  ReportExportDto,
  TransactionContext,
} from '@utkarsh/domain';
import { Prisma, type PrismaClient, getPrismaExecutor } from '../client.js';

export type PrismaPaymentsReportingRepository = PaymentsReportingRepositoryPort;

export function PrismaPaymentsReportingRepository(
  prisma: PrismaClient
): PaymentsReportingRepositoryPort {
  return ({
    async findCustomerIdByUserId(userId: string, tx?: TransactionContext) {
      const db = getPrismaExecutor(prisma, tx);
      const u = await db.user.findUnique({ where: { id: userId }, select: { id: true, fullName: true } });
      return u ? { id: u.id, fullName: u.fullName } : null;
    },

    async findApplicationForLenderOutcome(applicationId: string, tx: TransactionContext) {
      const db = getPrismaExecutor(prisma, tx);
      const app = await db.application.findUnique({ where: { id: applicationId } });
      if (!app) return null;
      return {
        id: app.id,
        referenceCode: app.ref,
        customerId: app.userId,
        status: app.status,
        version: app.version,
        lenderReferenceId: null,
      };
    },

    async insertLenderOutcomeAndTransitionApp(input: any, tx: any): Promise<LenderOutcomeDto> {
      const db = getPrismaExecutor(prisma, tx);
      const isApproved = input.outcome === 'APPROVED';
      const now = new Date();
      await db.application.update({
        where: { id: input.applicationId },
        data: {
          status: isApproved ? 'APPROVED' : 'REJECTED',
          isDraft: false,
          decisionAmountPaise:
            input.sanctionAmountPaise != null ? BigInt(input.sanctionAmountPaise) : null,
          decisionNote: input.remarksSafe ?? input.evidenceReference,
          decidedBy: input.recordedByUserId,
          decidedAt: now,
          version: { increment: 1 },
        },
      });
      const ev = await db.entityEvent.create({
        data: {
          entityType: 'APPLICATION',
          entityId: input.applicationId,
          eventKind: 'STATUS',
          visibility: 'CUSTOMER',
          actorId: input.recordedByUserId,
          message:
            input.remarksSafe ??
            (isApproved
              ? 'Loan application approved by our manager'
              : 'Loan application rejected by our manager'),
          meta: {
            outcome: input.outcome,
            evidenceReference: input.evidenceReference,
            sanctionAmountPaise: input.sanctionAmountPaise ?? null,
          } as Prisma.InputJsonValue,
        },
      });
      return {
        id: ev.id,
        applicationId: input.applicationId,
        lenderReferenceId: null,
        outcome: input.outcome,
        evidenceReference: input.evidenceReference,
        sanctionAmountPaise: input.sanctionAmountPaise ?? null,
        remarksSafe: input.remarksSafe ?? null,
        recordedAt: now.toISOString(),
      } as any;
    },

    async listCustomerPaymentsAndReceipts() {
      return { payments: [], receipts: [] };
    },

    async findReceiptById(): Promise<ReceiptRecordDto | null> {
      return null;
    },

    async listAdminPayments() {
      return { items: [], total: 0 };
    },

    async createAuthorizedPaymentOrder(input: any, tx: any): Promise<PaymentRecordDto> {
      const db = getPrismaExecutor(prisma, tx);
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      const rec: PaymentRecordDto = {
        id,
        referenceCode: `UTK-PAY-${String(Date.now()).slice(-6)}`,
        applicationId: input.applicationId,
        applicationReferenceCode: input.applicationId.slice(0, 8),
        customerId: input.customerId,
        customerName: 'Applicant',
        category: input.category,
        amountPaise: input.amountPaise,
        currency: 'INR',
        status: 'INITIATED' as PaymentStatus,
        provider: input.provider,
        providerOrderId: input.providerOrderId,
        providerTransactionIdMasked: null,
        providerAccountRefMasked: input.providerAccountRefMasked ?? null,
        verifiedAt: null,
        createdAt: now,
        updatedAt: now,
        version: 1,
      };
      await db.systemConfig.create({
        data: {
          category: 'PAYMENT',
          key: id,
          isEnabled: true,
          value: rec as unknown as Prisma.InputJsonValue,
        },
      });
      return rec;
    },

    async findPaymentById(paymentId: string, tx?: TransactionContext) {
      const db = getPrismaExecutor(prisma, tx);
      const row = await db.systemConfig.findUnique({
        where: { category_key: { category: 'PAYMENT', key: paymentId } },
      });
      return row?.value ? (row.value as unknown as PaymentRecordDto) : null;
    },

    async findPaymentByProviderOrder(provider: string, providerOrderId: string, tx: TransactionContext) {
      const db = getPrismaExecutor(prisma, tx);
      const rows = await db.systemConfig.findMany({ where: { category: 'PAYMENT' } });
      const found = rows
        .map((r) => r.value as unknown as PaymentRecordDto)
        .find((p) => p.provider === provider && p.providerOrderId === providerOrderId);
      return found ?? null;
    },

    async recordWebhookInboxIfNew(provider: any, externalEventId: any, eventType: any, sanitizedPayload: any, tx: any): Promise<boolean> {
      const db = getPrismaExecutor(prisma, tx);
      const key = `${provider}:${externalEventId}`;
      const existing = await db.systemConfig.findUnique({
        where: { category_key: { category: 'WEBHOOK_INBOX', key } },
      });
      if (existing) return false;
      await db.systemConfig.create({
        data: {
          category: 'WEBHOOK_INBOX',
          key,
          isEnabled: true,
          value: { eventType, sanitizedPayload } as Prisma.InputJsonValue,
        },
      });
      return true;
    },

    async transitionPaymentAndMaybeCreateReceipt(input: any, tx: any) {
      const existing = await this.findPaymentById(input.paymentId, tx);
      if (!existing) return null;
      const updated: PaymentRecordDto = {
        ...existing,
        status: input.toStatus,
        verifiedAt: input.toStatus === 'SUCCESS_VERIFIED' ? new Date().toISOString() : existing.verifiedAt,
        updatedAt: new Date().toISOString(),
        version: existing.version + 1,
      };
      const db = getPrismaExecutor(prisma, tx);
      await db.systemConfig.update({
        where: { category_key: { category: 'PAYMENT', key: input.paymentId } },
        data: { value: updated as unknown as Prisma.InputJsonValue },
      });
      return { payment: updated, receipt: null };
    },

    async listAdminCustomers(filter: any) {
      const where: Prisma.UserWhereInput = {
        role: 'CUSTOMER',
        ...(filter.search
          ? {
              OR: [
                { fullName: { contains: filter.search, mode: 'insensitive' } },
                { email: { contains: filter.search, mode: 'insensitive' } },
                { mobile: { contains: filter.search } },
              ],
            }
          : {}),
      };
      const [total, rows] = await Promise.all([
        prisma.user.count({ where }),
        prisma.user.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          take: filter.limit,
          skip: filter.offset,
        }),
      ]);
      const userIds = rows.map((u) => u.id);
      const userEmails = rows.map((u) => u.email).filter((e): e is string => Boolean(e));
      const userPhones = rows.map((u) => u.mobile).filter((p): p is string => Boolean(p));
      const [appCounts, ticketCounts, matchingLeads, assignedApps] = userIds.length
        ? await Promise.all([
            prisma.application.groupBy({
              by: ['userId'],
              where: { userId: { in: userIds } },
              _count: { _all: true },
            }),
            prisma.supportTicket.groupBy({
              by: ['userId'],
              where: { userId: { in: userIds } },
              _count: { _all: true },
            }),
            userEmails.length || userPhones.length
              ? prisma.lead.findMany({
                  where: {
                    OR: [
                      ...(userEmails.length ? [{ email: { in: userEmails } }] : []),
                      ...(userPhones.length ? [{ phone: { in: userPhones } }] : []),
                    ],
                  },
                  select: { email: true, phone: true },
                })
              : Promise.resolve([]),
            prisma.application.findMany({
              where: { userId: { in: userIds }, assignedStaffId: { not: null } },
              orderBy: { createdAt: 'desc' },
              select: { userId: true, assignedStaffId: true },
            }),
          ])
        : [[], [], [], []];
      const staffIds = Array.from(
        new Set(assignedApps.map((a) => a.assignedStaffId).filter((id): id is string => Boolean(id)))
      );
      const staffUsers = staffIds.length
        ? await prisma.user.findMany({
            where: { id: { in: staffIds } },
            select: { id: true, fullName: true },
          })
        : [];
      const staffNameMap = new Map(staffUsers.map((s) => [s.id, s.fullName]));
      const customerStaffMap = new Map<string, { id: string; name: string }>();
      for (const a of assignedApps) {
        if (a.assignedStaffId && !customerStaffMap.has(a.userId)) {
          customerStaffMap.set(a.userId, {
            id: a.assignedStaffId,
            name: staffNameMap.get(a.assignedStaffId) ?? 'Assigned Staff',
          });
        }
      }
      const appCountMap = new Map(appCounts.map((c) => [c.userId, c._count._all]));
      const ticketCountMap = new Map(ticketCounts.map((c) => [c.userId, c._count._all]));

      const items: AdminCustomerItemDto[] = rows.map((u) => {
        const leadsCount = matchingLeads.filter(
          (l) =>
            (u.email && l.email && l.email.toLowerCase() === u.email.toLowerCase()) ||
            (u.mobile && l.phone && l.phone === u.mobile)
        ).length;
        const staff = customerStaffMap.get(u.id) ?? null;
        return {
          id: u.id,
          userId: u.id,
          fullName: u.fullName,
          mobileMasked: u.mobile ?? null,
          emailMasked: u.email ?? null,
          stateCode: u.stateCode,
          city: u.city,
          marketingOptIn: false,
          preferredLanguage: u.language,
          applicationsCount: appCountMap.get(u.id) ?? 0,
          leadsCount,
          ticketsCount: ticketCountMap.get(u.id) ?? 0,
          assignedStaffId: staff?.id ?? null,
          assignedStaffName: staff?.name ?? null,
          createdAt: u.createdAt.toISOString(),
        };
      }) as any;
      return { items, total };
    },

    async getAdminCustomerDetail(customerId: string) {
      const u = await prisma.user.findUnique({ where: { id: customerId } });
      if (!u) return null;
      const [apps, tickets] = await Promise.all([
        prisma.application.findMany({ where: { userId: customerId }, orderBy: { updatedAt: 'desc' } }),
        prisma.supportTicket.findMany({ where: { userId: customerId }, orderBy: { createdAt: 'desc' } }),
      ]);
      return {
        customer: {
          id: u.id,
          userId: u.id,
          fullName: u.fullName,
          mobileMasked: u.mobile ?? null,
          emailMasked: u.email ?? null,
          stateCode: u.stateCode,
          city: u.city,
          marketingOptIn: false,
          preferredLanguage: u.language,
          applicationsCount: apps.length,
          leadsCount: 0,
          ticketsCount: tickets.length,
          createdAt: u.createdAt.toISOString(),
        },
        applications: apps.map((a) => ({
          id: a.id,
          referenceCode: a.ref,
          productTitle: a.productSlug,
          requestedAmountPaise: Number(a.requestedAmountPaise),
          status: a.status,
          updatedAt: a.updatedAt.toISOString(),
        })),
        leads: [],
        tickets: tickets.map((t) => ({
          id: t.id,
          referenceCode: t.ref,
          subject: t.subject,
          status: t.status,
          createdAt: t.createdAt.toISOString(),
        })),
        consents: [],
      };
    },

    async getDashboardAnalytics(): Promise<AdminDashboardAnalyticsDto> {
      const [
        totalLeads,
        newOrQueuedLeads,
        assignedLeads,
        activeDraftApplications,
        submittedApplications,
        lenderConfirmedApproved,
        lenderConfirmedDeclined,
        overdueTasks,
        openSupportTickets,
        leadsByStateRaw,
        leadsBySourceRaw,
        appsByProductRaw,
      ] = await Promise.all([
        prisma.lead.count(),
        prisma.lead.count({ where: { status: { in: ['NEW', 'QUEUED'] } } }),
        prisma.lead.count({ where: { status: 'ASSIGNED' } }),
        prisma.application.count({ where: { isDraft: true } }),
        prisma.application.count({ where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW'] } } }),
        prisma.application.count({ where: { status: 'APPROVED' } }),
        prisma.application.count({ where: { status: 'REJECTED' } }),
        prisma.task.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] }, dueAt: { lt: new Date() } } }),
        prisma.supportTicket.count({ where: { status: { notIn: ['RESOLVED', 'CLOSED'] } } }),
        prisma.lead.groupBy({ by: ['stateCode'], _count: { _all: true } }),
        prisma.lead.groupBy({ by: ['source'], _count: { _all: true } }),
        prisma.application.groupBy({ by: ['productSlug'], _count: { _all: true } }),
      ]);

      return {
        timezone: 'Asia/Kolkata',
        dateRange: { from: null, to: null },
        kpis: {
          totalLeads,
          newOrQueuedLeads,
          assignedLeads,
          contactedUniqueLeads: Math.max(0, totalLeads - newOrQueuedLeads - assignedLeads),
          activeDraftApplications,
          submittedApplications,
          documentsActionPending: 0,
          lenderReviewCount: 0,
          lenderConfirmedApproved,
          lenderConfirmedDeclined,
          overdueTasks,
          openSupportTickets,
          verifiedPaymentsCount: 0,
          verifiedPaymentsTotalPaise: 0,
        },
        leadsByState: leadsByStateRaw
          .filter((r) => Boolean(r.stateCode))
          .map((r) => ({ stateCode: r.stateCode!, stateName: r.stateCode!, count: r._count._all })),
        leadsBySource: leadsBySourceRaw.map((r) => ({ source: r.source, count: r._count._all })),
        leadsByStatus: [],
        applicationsByProduct: appsByProductRaw.map((r) => ({
          productSlug: r.productSlug,
          productTitle: r.productSlug,
          count: r._count._all,
        })),
        staffWorkload: [],
      };
    },

    async queryExportRows(exportType: any) {
      if (exportType === 'LEADS') {
        const rows = await prisma.lead.findMany({ take: 500, orderBy: { createdAt: 'desc' } });
        return {
          headers: ['Reference', 'Name', 'Phone', 'Source', 'Status', 'State'],
          rows: rows.map((r) => ({
            Reference: r.ref,
            Name: r.fullName,
            Phone: r.phone,
            Source: r.source,
            Status: r.status,
            State: r.stateCode ?? '',
          })),
        };
      }
      if (exportType === 'APPLICATIONS') {
        const rows = await prisma.application.findMany({ take: 500, orderBy: { createdAt: 'desc' } });
        return {
          headers: ['Reference', 'Product', 'AmountPaise', 'Status', 'IsDraft'],
          rows: rows.map((r) => ({
            Reference: r.ref,
            Product: r.productSlug,
            AmountPaise: Number(r.requestedAmountPaise),
            Status: r.status,
            IsDraft: String(r.isDraft),
          })),
        };
      }
      return { headers: [], rows: [] };
    },

    async insertReportExport(input: any, tx: any): Promise<ReportExportDto> {
      const db = getPrismaExecutor(prisma, tx);
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      const rec: ReportExportDto = {
        id,
        exportType: input.exportType,
        format: input.format,
        status: 'READY',
        rowCount: input.rowCount,
        expiresAt: null,
        createdAt: now,
        completedAt: now,
      };
      await db.systemConfig.create({
        data: {
          category: 'REPORT_EXPORT',
          key: id,
          isEnabled: true,
          value: rec as unknown as Prisma.InputJsonValue,
        },
      });
      return rec;
    },

    async listReportExports(limit: any, offset: any): Promise<ReportExportDto[]> {
      const rows = await prisma.systemConfig.findMany({
        where: { category: 'REPORT_EXPORT' },
        orderBy: { updatedAt: 'desc' },
        take: limit,
        skip: offset,
      });
      return rows.map((r) => r.value as unknown as ReportExportDto);
    },

    async findReportExportById(exportId: string): Promise<ReportExportDto | null> {
      const row = await prisma.systemConfig.findUnique({
        where: { category_key: { category: 'REPORT_EXPORT', key: exportId } },
      });
      return row?.value ? (row.value as unknown as ReportExportDto) : null;
    },

    async getAdminSettingsOverview() {
      const [products, states, configs] = await Promise.all([
        prisma.loanProduct.findMany({ orderBy: { title: 'asc' } }),
        prisma.location.findMany({
          distinct: ['stateCode'],
          select: { stateCode: true, stateName: true, isServiceable: true },
          orderBy: { stateName: 'asc' },
        }),
        prisma.systemConfig.findMany({
          where: { category: { in: ['FEATURE_FLAG', 'INTEGRATION', 'RETENTION_JOB'] } },
        }),
      ]);

      return {
        products: products.map((p) => ({
          id: p.id,
          slug: p.slug,
          title: p.title,
          categoryValue: 'Loan',
          shortTag: 'Active',
          minAmountPaise: Number(p.minAmountPaise),
          maxAmountPaise: Number(p.maxAmountPaise),
          minTenureMonths: p.minTenureMonths,
          maxTenureMonths: p.maxTenureMonths,
          rateSummary: p.rateSummary,
          aprSummary: p.rateSummary,
          processingFeeSummary: 'Zero intermediary fee',
          minCibilLabel: '650+ CIBIL Score',
          isActive: p.isActive,
          formVersionId: p.id,
          formVersionNumber: 1,
          formStatus: 'PUBLISHED',
        })),
        locations: states.map((s) => ({
          code: s.stateCode,
          name: s.stateName,
          isServiceable: s.isServiceable,
        })),
        integrations: configs
          .filter((c) => c.category === 'INTEGRATION')
          .map((c) => {
            const v = (c.value as Record<string, unknown>) ?? {};
            return {
              provider: c.key,
              displayName: String(v.displayName ?? c.key),
              isEnabled: c.isEnabled,
              mode: String(v.mode ?? 'SANDBOX'),
              nonSecretConfig: {},
              lastSyncAt: null,
              lastError: null,
            };
          }),
        featureFlags: configs
          .filter((c) => c.category === 'FEATURE_FLAG')
          .map((c) => {
            const v = (c.value as Record<string, unknown>) ?? {};
            return {
              flagKey: c.key,
              enabled: c.isEnabled,
              description: String(v.description ?? c.key),
              updatedAt: c.updatedAt.toISOString(),
            };
          }),
        retentionJobs: configs
          .filter((c) => c.category === 'RETENTION_JOB')
          .map((c) => {
            const v = (c.value as Record<string, unknown>) ?? {};
            return {
              id: c.key,
              jobType: String(v.jobType ?? 'CLEANUP'),
              status: 'READY',
              affectedRows: typeof v.affectedRows === 'number' ? v.affectedRows : 0,
              runAt: c.updatedAt.toISOString(),
            };
          }),
      };
    },

    async publishNewFormVersion(productVersionId: any, stepsSchema: any, tx: any) {
      const db = getPrismaExecutor(prisma, tx);
      await db.loanProduct.update({
        where: { id: productVersionId },
        data: { formSchema: stepsSchema as Prisma.InputJsonValue },
      });
      return { formVersionId: productVersionId, versionNumber: 2 };
    },

    async updateIntegrationConfig(provider: any, patch: any, tx: any) {
      const db = getPrismaExecutor(prisma, tx);
      const existing = await db.systemConfig.findUnique({
        where: { category_key: { category: 'INTEGRATION', key: provider } },
      });
      const prev = (existing?.value as Record<string, unknown>) ?? {};
      const updated = await db.systemConfig.upsert({
        where: { category_key: { category: 'INTEGRATION', key: provider } },
        create: {
          category: 'INTEGRATION',
          key: provider,
          isEnabled: Boolean(patch.isEnabled),
          value: { ...prev, ...(patch.mode ? { mode: patch.mode } : {}) } as Prisma.InputJsonValue,
        },
        update: {
          ...(patch.isEnabled !== undefined ? { isEnabled: patch.isEnabled } : {}),
          value: { ...prev, ...(patch.mode ? { mode: patch.mode } : {}) } as Prisma.InputJsonValue,
        },
      });
      return {
        provider: updated.key,
        isEnabled: updated.isEnabled,
        mode: String((updated.value as Record<string, unknown>)?.mode ?? 'SANDBOX'),
      };
    },

    async executeRetentionCleanup(tx: any) {
      const db = getPrismaExecutor(prisma, tx);
      const delOtp = await db.otpChallenge.deleteMany({ where: { expiresAt: { lt: new Date() } } });
      const delSes = await db.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
      const total = delOtp.count + delSes.count;
      await db.systemConfig.create({
        data: {
          category: 'RETENTION_JOB',
          key: crypto.randomUUID(),
          isEnabled: true,
          value: { jobType: 'OTP_AND_SESSION_CLEANUP', affectedRows: total } as Prisma.InputJsonValue,
        },
      });
      return [
        { jobType: 'OTP_CLEANUP', affectedRows: delOtp.count },
        { jobType: 'SESSION_CLEANUP', affectedRows: delSes.count },
      ];
    },
  } as any) as PaymentsReportingRepositoryPort;
}
