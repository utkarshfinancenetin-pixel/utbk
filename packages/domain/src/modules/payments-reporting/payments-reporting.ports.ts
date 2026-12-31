import type { ApplicationStatus, PaymentStatus } from '@utkarsh/contracts';
import type { TransactionContext } from '../../shared/ports.js';

export interface PaymentRecordDto {
  id: string;
  referenceCode: string;
  applicationId: string;
  applicationReferenceCode: string;
  customerId: string;
  customerName: string;
  category: string;
  amountPaise: number;
  currency: string;
  status: PaymentStatus;
  provider: string;
  providerOrderId: string | null;
  providerTransactionIdMasked: string | null;
  providerAccountRefMasked: string | null;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface ReceiptRecordDto {
  id: string;
  receiptNumber: string;
  paymentRecordId: string;
  applicationId: string;
  applicationReferenceCode: string;
  customerId: string;
  applicantName: string;
  category: string;
  amountPaise: number;
  currency: string;
  issuedAt: string;
  templateVersion: string;
  providerAccountRefMasked: string | null;
  metadata: Record<string, unknown>;
}

export interface LenderOutcomeDto {
  id: string;
  applicationId: string;
  lenderReferenceId: string | null;
  outcome: 'APPROVED' | 'DECLINED' | 'OTHER';
  evidenceReference: string;
  sanctionAmountPaise: number | null;
  remarksSafe: string | null;
  recordedAt: string;
}

export interface AdminCustomerItemDto {
  id: string;
  userId: string | null;
  fullName: string;
  mobileMasked: string;
  emailMasked: string | null;
  preferredLanguage: string;
  marketingOptIn: boolean;
  applicationsCount: number;
  leadsCount: number;
  ticketsCount: number;
  createdAt: string;
}

export interface AdminDashboardAnalyticsDto {
  timezone: string;
  dateRange: { from: string | null; to: string | null };
  kpis: {
    totalLeads: number;
    newOrQueuedLeads: number;
    assignedLeads: number;
    contactedUniqueLeads: number;
    activeDraftApplications: number;
    submittedApplications: number;
    documentsActionPending: number;
    lenderReviewCount: number;
    lenderConfirmedApproved: number;
    lenderConfirmedDeclined: number;
    openSupportTickets: number;
    overdueTasks: number;
    verifiedPaymentsCount: number;
    verifiedPaymentsTotalPaise: number;
  };
  leadsByStatus: Array<{ status: string; count: number }>;
  leadsBySource: Array<{ source: string; count: number }>;
  leadsByState: Array<{ stateCode: string; stateName: string; count: number }>;
  applicationsByProduct: Array<{ productSlug: string; productTitle: string; count: number }>;
  staffWorkload: Array<{
    staffId: string;
    fullName: string;
    availability: string;
    dailyQuota: number;
    assignedToday: number;
    openTasks: number;
  }>;
}

export interface ReportExportDto {
  id: string;
  exportType: string;
  format: 'CSV' | 'JSON';
  status: 'PENDING' | 'READY' | 'FAILED' | 'EXPIRED';
  rowCount: number;
  createdAt: string;
  completedAt: string | null;
  expiresAt: string | null;
}

export interface PaymentsReportingRepositoryPort {
  findCustomerIdByUserId(userId: string, tx?: TransactionContext): Promise<{
    customerId: string;
    fullName: string;
    email: string | null;
  } | null>;
  findApplicationForLenderOutcome(
    applicationId: string,
    tx: TransactionContext
  ): Promise<{
    id: string;
    referenceCode: string;
    customerId: string;
    customerUserId: string | null;
    status: ApplicationStatus;
    version: number;
    latestLenderRefId: string | null;
  } | null>;
  insertLenderOutcomeAndTransitionApp(
    input: {
      applicationId: string;
      expectedVersion: number;
      lenderReferenceId: string | null;
      fromStatus: ApplicationStatus;
      toStatus: ApplicationStatus;
      outcome: 'APPROVED' | 'DECLINED' | 'OTHER';
      evidenceReference: string;
      sanctionAmountPaise: number | null;
      remarksSafe: string | null;
      recordedByUserId: string;
    },
    tx: TransactionContext
  ): Promise<LenderOutcomeDto>;

  listCustomerPaymentsAndReceipts(customerId: string): Promise<{
    payments: PaymentRecordDto[];
    receipts: ReceiptRecordDto[];
  }>;
  findReceiptById(receiptId: string): Promise<ReceiptRecordDto | null>;
  listAdminPayments(filter: {
    status?: PaymentStatus;
    search?: string;
    limit: number;
    offset: number;
  }): Promise<{ items: PaymentRecordDto[]; total: number }>;
  createAuthorizedPaymentOrder(
    input: {
      applicationId: string;
      customerId: string;
      category: string;
      amountPaise: number;
      provider: string;
      providerOrderId: string;
      providerAccountRefMasked: string;
      idempotencyKey: string;
      actorUserId: string;
    },
    tx: TransactionContext
  ): Promise<PaymentRecordDto>;
  findPaymentById(paymentId: string, tx?: TransactionContext): Promise<(PaymentRecordDto & { applicationId: string }) | null>;
  findPaymentByProviderOrder(
    provider: string,
    providerOrderId: string,
    tx: TransactionContext
  ): Promise<{
    id: string;
    referenceCode: string;
    applicationId: string;
    customerId: string;
    category: string;
    amountPaise: number;
    currency: string;
    status: PaymentStatus;
    version: number;
    customerUserId: string | null;
    customerEmail: string | null;
  } | null>;
  recordWebhookInboxIfNew(
    provider: string,
    externalEventId: string,
    eventType: string,
    sanitizedPayload: Record<string, unknown>,
    tx: TransactionContext
  ): Promise<boolean>;
  transitionPaymentAndMaybeCreateReceipt(
    input: {
      paymentId: string;
      expectedVersion: number;
      fromStatus: PaymentStatus;
      toStatus: PaymentStatus;
      providerTransactionId?: string | null;
      providerAccountRefMasked?: string | null;
      providerEventId?: string | null;
      eventType: string;
      sanitizedPayload: Record<string, unknown>;
      actorUserId?: string | null;
      issueReceipt?: {
        applicationId: string;
        customerId: string;
        amountPaise: number;
        currency: string;
        category: string;
      } | null;
    },
    tx: TransactionContext
  ): Promise<{ payment: PaymentRecordDto; receipt: ReceiptRecordDto | null }>;

  listAdminCustomers(filter: {
    search?: string;
    limit: number;
    offset: number;
  }): Promise<{ items: AdminCustomerItemDto[]; total: number }>;
  getAdminCustomerDetail(customerId: string): Promise<{
    customer: AdminCustomerItemDto;
    applications: Array<{ id: string; referenceCode: string; productTitle: string; requestedAmountPaise: number; status: string; createdAt: string }>;
    leads: Array<{ id: string; referenceCode: string; source: string; status: string; productSlug: string | null; createdAt: string }>;
    tickets: Array<{ id: string; referenceCode: string; subject: string; status: string; createdAt: string }>;
  } | null>;

  getDashboardAnalytics(filter: { from?: string; to?: string; stateCode?: string; productSlug?: string }): Promise<AdminDashboardAnalyticsDto>;
  queryExportRows(
    exportType: 'LEADS' | 'APPLICATIONS' | 'SUPPORT_TICKETS' | 'AUDIT_LOGS',
    filters: Record<string, unknown>
  ): Promise<{ headers: string[]; rows: Array<Record<string, unknown>> }>;
  insertReportExport(
    input: {
      requestedByUserId: string;
      exportType: string;
      format: 'CSV' | 'JSON';
      filters: Record<string, unknown>;
      rowCount: number;
      storageKey: string;
    },
    tx: TransactionContext
  ): Promise<ReportExportDto>;
  listReportExports(limit: number, offset: number): Promise<{ items: ReportExportDto[]; total: number }>;
  findReportExportById(exportId: string): Promise<(ReportExportDto & { filters: Record<string, unknown> }) | null>;

  getAdminSettingsOverview(): Promise<{
    products: Array<{
      id: string;
      slug: string;
      title: string;
      categoryValue: string;
      shortTag: string;
      isActive: boolean;
      productVersionId: string;
      versionNumber: number;
      minAmountPaise: number;
      maxAmountPaise: number;
      minTenureMonths: number;
      maxTenureMonths: number;
      rateSummary: string;
      aprSummary: string;
      formVersionId: string | null;
      formStatus: string | null;
    }>;
    integrations: Array<{
      provider: string;
      displayName: string;
      isEnabled: boolean;
      mode: string;
      nonSecretConfig: Record<string, unknown>;
      lastSyncAt: string | null;
      lastError: string | null;
      updatedAt: string;
    }>;
    featureFlags: Array<{
      flagKey: string;
      enabled: boolean;
      description: string;
      updatedAt: string;
    }>;
    retentionJobs: Array<{
      id: string;
      jobType: string;
      status: string;
      affectedRows: number;
      runAt: string;
    }>;
    locations: Array<{ code: string; name: string; isServiceable: boolean }>;
  }>;
  createProductWithV1Form(
    input: {
      slug: string;
      title: string;
      categoryValue: string;
      shortTag: string;
      minAmountPaise: number;
      maxAmountPaise: number;
      minTenureMonths: number;
      maxTenureMonths: number;
      rateSummary: string;
      aprSummary: string;
      processingFeeSummary: string;
      minCibilLabel: string;
    },
    tx: TransactionContext
  ): Promise<{ productId: string; formVersionId: string }>;
  publishNewFormVersion(
    productVersionId: string,
    stepsSchema: Record<string, unknown>,
    tx: TransactionContext
  ): Promise<{ formVersionId: string; versionNumber: number }>;
  updateIntegrationConfig(
    provider: string,
    patch: { isEnabled?: boolean; mode?: string; nonSecretConfig?: Record<string, unknown> },
    tx: TransactionContext
  ): Promise<{ provider: string; isEnabled: boolean; mode: string } | null>;
  executeRetentionCleanup(tx: TransactionContext): Promise<Array<{ jobType: string; affectedRows: number }>>;
}
