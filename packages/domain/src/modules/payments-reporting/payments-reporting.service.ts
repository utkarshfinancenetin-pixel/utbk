import crypto from 'node:crypto';
import {
  DECISION_ALLOWED_FROM_STATUSES,
  OUTBOX_EVENT_TYPES,
  PERMISSIONS,
  toSafeCsv,
  type ApplicationStatus,
  type PaymentStatus,
} from '@utkarsh/contracts';
import {
  ApplicationErrors,
  BadInputError,
  ConflictError,
  ForbiddenError,
  InvalidTransitionError,
  NotFoundError,
} from '../../shared/errors.js';
import {
  assertInternalMfa,
  assertPermission,
  type AuthActorContext,
} from '../../shared/rbac.js';
import {
  assertApplicationTransition,
  assertPaymentTransition,
  buildOutboxEvent,
} from '../../shared/state-machines.js';
import type { AuditRepositoryPort, UnitOfWork } from '../../shared/ports.js';
import type { OutboxStorePort } from '../identity/identity.ports.js';
import type {
  AdminCustomerItemDto,
  AdminDashboardAnalyticsDto,
  LenderOutcomeDto,
  PaymentRecordDto,
  PaymentsReportingRepositoryPort,
  ReceiptRecordDto,
  ReportExportDto,
} from './payments-reporting.ports.js';

export interface PaymentsFeatureFlags {
  customerPaymentCollection: boolean;
  lenderHandoff: boolean;
  paymentProvider: string;
}

export type PaymentsAndReportingService = ReturnType<typeof PaymentsAndReportingService>;

export function PaymentsAndReportingService(
  uow: UnitOfWork,
  repo: PaymentsReportingRepositoryPort,
  outbox: OutboxStorePort,
  audit: AuditRepositoryPort,
  featureFlags: PaymentsFeatureFlags
) {
  return {
    async recordVerifiedLenderOutcome(actor: AuthActorContext, input: {
      applicationId: string;
      outcome: 'APPROVED' | 'DECLINED' | 'OTHER';
      evidenceReference: string;
      sanctionAmountPaise?: number | null;
      remarksSafe?: string | null;
      requestId?: string;
    }): Promise<LenderOutcomeDto> {
    assertPermission(actor, PERMISSIONS.APPLICATION_LENDER_OUTCOME);
    assertInternalMfa(actor);

    const evidence = input.evidenceReference.trim();
    if (evidence.length < 4) {
      throw BadInputError('Verified lender evidence reference is required');
    }

    const correlationId = input.requestId || crypto.randomUUID();

    return uow.runInTransaction(async (tx) => {
      const app = await repo.findApplicationForLenderOutcome(input.applicationId, tx);
      if (!app) {
        throw ApplicationErrors.notFound();
      }

      if (!DECISION_ALLOWED_FROM_STATUSES.includes(app.status)) {
        throw ApplicationErrors.invalidDecisionStage(app.status);
      }

      const terminalTarget: ApplicationStatus =
        input.outcome === 'APPROVED'
          ? 'LENDER_CONFIRMED_APPROVED'
          : input.outcome === 'DECLINED'
            ? 'LENDER_CONFIRMED_DECLINED'
            : 'LENDER_CONFIRMED_OTHER';

      // Verify state machine step compatibility
      assertApplicationTransition(app.status, 'LENDER_DECISION_RECORDED');
      assertApplicationTransition('LENDER_DECISION_RECORDED', terminalTarget);

      if (input.outcome === 'APPROVED' && input.sanctionAmountPaise !== undefined && input.sanctionAmountPaise !== null) {
        if (!Number.isInteger(input.sanctionAmountPaise) || input.sanctionAmountPaise <= 0) {
          throw BadInputError('Sanction amount must be a positive integer in paise');
        }
      }

      const record = await repo.insertLenderOutcomeAndTransitionApp(
        {
          applicationId: app.id,
          expectedVersion: app.version,
          lenderReferenceId: app.latestLenderRefId,
          fromStatus: app.status,
          toStatus: terminalTarget,
          outcome: input.outcome,
          evidenceReference: evidence,
          sanctionAmountPaise: input.sanctionAmountPaise ?? null,
          remarksSafe: input.remarksSafe?.trim() || null,
          recordedByUserId: actor.userId,
        },
        tx
      );

      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.APPLICATION_LENDER_OUTCOME_RECORDED,
          aggregateType: 'Application',
          aggregateId: app.id,
          aggregateVersion: app.version + 1,
          correlationId,
          actorId: actor.userId,
          actorType: 'USER',
          payload: {
            referenceCode: app.referenceCode,
            outcome: input.outcome,
            evidenceReference: evidence,
          },
        }),
        tx
      );

      if (app.customerUserId) {
        await outbox.enqueue(
          buildOutboxEvent({
            eventType: OUTBOX_EVENT_TYPES.NOTIFICATION_REQUESTED,
            aggregateType: 'Application',
            aggregateId: app.id,
            aggregateVersion: app.version + 1,
            correlationId,
            actorType: 'SYSTEM',
            payload: {
              channel: 'IN_APP',
              templateKey: 'APPLICATION_LENDER_OUTCOME',
              recipientUserId: app.customerUserId,
              title:
                input.outcome === 'APPROVED'
                  ? `Application Approved — ${app.referenceCode}`
                  : input.outcome === 'DECLINED'
                    ? `Application Update — ${app.referenceCode}`
                    : `Decision Recorded — ${app.referenceCode}`,
              message:
                input.outcome === 'APPROVED'
                  ? `Your loan application ${app.referenceCode} is approved! Sign in to view details.`
                  : `There is a decision update on your loan application ${app.referenceCode}. Sign in to view details.`,
              actionUrl: `/customer/applications/${app.id}/track`,
            },
          }),
          tx
        );
      }

      await audit.record(
        {
          actorUserId: actor.userId,
          actorRoles: actor.roles,
          action: 'application.decision_recorded',
          entityType: 'Application',
          entityId: app.id,
          requestId: correlationId,
          reason: evidence,
          diffSummary: { from: app.status, to: terminalTarget, outcome: input.outcome },
          outcome: 'SUCCESS',
        },
        tx
      );

      return record;
    });
  },

    async getCustomerPaymentsAndReceipts(actor: AuthActorContext): Promise<{
    paymentCollectionEnabled: boolean;
    noPaymentDueMessage: string;
    payments: PaymentRecordDto[];
    receipts: ReceiptRecordDto[];
  }> {
    assertPermission(actor, PERMISSIONS.PAYMENT_READ_OWN);
    const customer = await repo.findCustomerIdByUserId(actor.userId);
    if (!customer) throw NotFoundError('Customer profile not found');

    const { payments, receipts } = await repo.listCustomerPaymentsAndReceipts(customer.customerId);
    return {
      paymentCollectionEnabled: featureFlags.customerPaymentCollection,
      noPaymentDueMessage:
        payments.length === 0
          ? 'No payment due. Utkarsh Finance never charges an intermediary submission, verification, or approval fee.'
          : 'Displaying verified payment and direct lender-approved fee records only. Payment never guarantees loan sanction.',
      payments,
      receipts,
    };
  },

    async getCustomerReceipt(actor: AuthActorContext, receiptId: string, requestId?: string): Promise<ReceiptRecordDto> {
    assertPermission(actor, PERMISSIONS.PAYMENT_READ_OWN);
    const customer = await repo.findCustomerIdByUserId(actor.userId);
    if (!customer) throw NotFoundError('Customer profile not found');

    const receipt = await repo.findReceiptById(receiptId);
    if (!receipt) throw NotFoundError('Receipt record not found');
    if (receipt.customerId !== customer.customerId) {
      throw ForbiddenError('Cannot access receipt belonging to another customer');
    }

    await audit.record({
      actorUserId: actor.userId,
      actorRoles: actor.roles,
      action: 'receipt.viewed',
      entityType: 'RECEIPT',
      entityId: receipt.id,
      requestId: requestId ?? null,
      outcome: 'SUCCESS',
    });

    return receipt;
  },

    async initiateAuthorizedLenderFeeRecord(actor: AuthActorContext, input: {
      applicationId: string;
      customerId: string;
      category: string;
      amountPaise: number;
      providerAccountRefMasked: string;
      idempotencyKey: string;
      requestId?: string;
    }): Promise<PaymentRecordDto> {
    assertPermission(actor, PERMISSIONS.PAYMENT_RECONCILE);
    assertInternalMfa(actor);

    if (!featureFlags.customerPaymentCollection || featureFlags.paymentProvider === 'disabled') {
      throw ForbiddenError(
        'FEATURE_CUSTOMER_PAYMENT_COLLECTION is disabled until legal/lender authorization confirms approved payment routing.'
      );
    }

    if (!Number.isInteger(input.amountPaise) || input.amountPaise <= 0) {
      throw BadInputError('Amount in paise must be a positive integer');
    }

    return uow.runInTransaction(async (tx) => {
      const orderId = `ord_${crypto.randomUUID().replace(/-/g, '').slice(0, 18)}`;
      const payment = await repo.createAuthorizedPaymentOrder(
        {
          applicationId: input.applicationId,
          customerId: input.customerId,
          category: input.category,
          amountPaise: input.amountPaise,
          provider: featureFlags.paymentProvider,
          providerOrderId: orderId,
          providerAccountRefMasked: input.providerAccountRefMasked,
          idempotencyKey: input.idempotencyKey,
          actorUserId: actor.userId,
        },
        tx
      );

      await audit.record(
        {
          actorUserId: actor.userId,
          actorRoles: actor.roles,
          action: 'payment.initiated',
          entityType: 'PAYMENT',
          entityId: payment.id,
          requestId: input.requestId ?? null,
          outcome: 'SUCCESS',
        },
        tx
      );

      return payment;
    });
  },

    async handleVerifiedPaymentWebhook(input: {
    provider: string;
    externalEventId: string;
    providerOrderId: string;
    providerTransactionId: string;
    amountPaise: number;
    currency: string;
    targetStatus: 'SUCCESS_VERIFIED' | 'FAILED' | 'REFUNDED';
    accountRefMasked?: string;
    requestId?: string;
  }): Promise<{ processed: boolean; status: PaymentStatus; receiptNumber?: string }> {
    const correlationId = input.requestId || crypto.randomUUID();

    return uow.runInTransaction(async (tx) => {
      const isNew = await repo.recordWebhookInboxIfNew(
        input.provider,
        input.externalEventId,
        `payment.${input.targetStatus.toLowerCase()}`,
        {
          providerOrderId: input.providerOrderId,
          targetStatus: input.targetStatus,
          currency: input.currency,
        },
        tx
      );
      if (!isNew) {
        return { processed: false, status: input.targetStatus };
      }

      const existing = await repo.findPaymentByProviderOrder(input.provider, input.providerOrderId, tx);
      if (!existing) {
        throw NotFoundError('Associated payment order not found');
      }

      // Amount/currency mismatch safety check -> flag RECONCILIATION_REQUIRED instead of accepting!
      let finalTargetStatus: PaymentStatus = input.targetStatus;
      if (input.amountPaise !== existing.amountPaise || input.currency.toUpperCase() !== existing.currency) {
        finalTargetStatus = 'RECONCILIATION_REQUIRED';
      }

      assertPaymentTransition(existing.status, finalTargetStatus);

      const res = await repo.transitionPaymentAndMaybeCreateReceipt(
        {
          paymentId: existing.id,
          expectedVersion: existing.version,
          fromStatus: existing.status,
          toStatus: finalTargetStatus,
          providerTransactionId: input.providerTransactionId,
          providerAccountRefMasked: input.accountRefMasked ?? null,
          providerEventId: input.externalEventId,
          eventType:
            finalTargetStatus === 'RECONCILIATION_REQUIRED'
              ? 'AMOUNT_MISMATCH_DETECTED'
              : `WEBHOOK_${finalTargetStatus}`,
          sanitizedPayload: {
            currency: input.currency,
            amountPaise: input.amountPaise,
            expectedAmountPaise: existing.amountPaise,
          },
          issueReceipt:
            finalTargetStatus === 'SUCCESS_VERIFIED'
              ? {
                  applicationId: existing.applicationId,
                  customerId: existing.customerId,
                  amountPaise: existing.amountPaise,
                  currency: existing.currency,
                  category: existing.category,
                }
              : null,
        },
        tx
      );

      if (finalTargetStatus === 'SUCCESS_VERIFIED') {
        await outbox.enqueue(
          buildOutboxEvent({
            eventType: OUTBOX_EVENT_TYPES.PAYMENT_STATUS_VERIFIED,
            aggregateType: 'PAYMENT',
            aggregateId: existing.id,
            aggregateVersion: res.payment.version,
            correlationId,
            actorType: 'WEBHOOK',
            payload: { referenceCode: existing.referenceCode, amountPaise: existing.amountPaise },
          }),
          tx
        );
        if (res.receipt) {
          await outbox.enqueue(
            buildOutboxEvent({
              eventType: OUTBOX_EVENT_TYPES.RECEIPT_GENERATED,
              aggregateType: 'RECEIPT',
              aggregateId: res.receipt.id,
              aggregateVersion: 1,
              correlationId,
              actorType: 'SYSTEM',
              payload: { receiptNumber: res.receipt.receiptNumber, paymentId: existing.id },
            }),
            tx
          );
          if (existing.customerUserId) {
            await outbox.enqueue(
              buildOutboxEvent({
                eventType: OUTBOX_EVENT_TYPES.NOTIFICATION_REQUESTED,
                aggregateType: 'RECEIPT',
                aggregateId: res.receipt.id,
                aggregateVersion: 1,
                correlationId,
                actorType: 'SYSTEM',
                payload: {
                  channel: 'IN_APP',
                  templateKey: 'RECEIPT_GENERATED',
                  recipientUserId: existing.customerUserId,
                  title: `Verified Receipt Issued — ${res.receipt.receiptNumber}`,
                  message: `Payment record verified. Receipt ${res.receipt.receiptNumber} is ready (not a loan sanction letter).`,
                  actionUrl: `/customer/payments`,
                },
              }),
              tx
            );
          }
        }
      } else if (finalTargetStatus === 'RECONCILIATION_REQUIRED') {
        await outbox.enqueue(
          buildOutboxEvent({
            eventType: OUTBOX_EVENT_TYPES.PAYMENT_RECONCILIATION_REQUIRED,
            aggregateType: 'PAYMENT',
            aggregateId: existing.id,
            aggregateVersion: res.payment.version,
            correlationId,
            actorType: 'WEBHOOK',
            payload: { referenceCode: existing.referenceCode, reason: 'Amount or currency mismatch' },
          }),
          tx
        );
      }

      return {
        processed: true,
        status: finalTargetStatus,
        receiptNumber: res.receipt?.receiptNumber,
      };
    });
  },

    async listAdminPayments(actor: AuthActorContext, filter: { status?: PaymentStatus; search?: string; limit: number; offset: number }) {
    assertPermission(actor, PERMISSIONS.PAYMENT_READ_ALL);
    assertInternalMfa(actor);
    return repo.listAdminPayments(filter);
  },

    async reconcilePayment(actor: AuthActorContext, paymentId: string, input: { targetStatus: PaymentStatus; reason: string; evidenceReference: string }, requestId?: string): Promise<PaymentRecordDto> {
    assertPermission(actor, PERMISSIONS.PAYMENT_RECONCILE);
    assertInternalMfa(actor);

    const correlationId = requestId || crypto.randomUUID();
    return uow.runInTransaction(async (tx) => {
      const payment = await repo.findPaymentById(paymentId, tx);
      if (!payment) throw NotFoundError('Payment record not found');

      // Compliance rule: never allow operator to manually override FAILED -> SUCCESS_VERIFIED
      if (payment.status === 'FAILED' && input.targetStatus === 'SUCCESS_VERIFIED') {
        throw ForbiddenError(
          'Cannot manually flip FAILED payment to SUCCESS_VERIFIED; gateway verification webhook/settlement required'
        );
      }

      assertPaymentTransition(payment.status, input.targetStatus);

      const res = await repo.transitionPaymentAndMaybeCreateReceipt(
        {
          paymentId,
          expectedVersion: payment.version,
          fromStatus: payment.status,
          toStatus: input.targetStatus,
          eventType: 'ADMIN_RECONCILIATION',
          sanitizedPayload: {
            reason: input.reason.trim(),
            evidenceReference: input.evidenceReference.trim(),
          },
          actorUserId: actor.userId,
          issueReceipt: null,
        },
        tx
      );

      await audit.record(
        {
          actorUserId: actor.userId,
          actorRoles: actor.roles,
          action: 'payment.reconciled',
          entityType: 'PAYMENT',
          entityId: paymentId,
          requestId: correlationId,
          reason: `${input.reason.trim()} [${input.evidenceReference.trim()}]`,
          diffSummary: { from: payment.status, to: input.targetStatus },
          outcome: 'SUCCESS',
        },
        tx
      );

      return res.payment;
    });
  },

    async listAdminCustomers(actor: AuthActorContext, filter: { search?: string; limit: number; offset: number }): Promise<{ items: AdminCustomerItemDto[]; total: number }> {
    assertPermission(actor, PERMISSIONS.CUSTOMER_READ_ALL);
    assertInternalMfa(actor);
    return repo.listAdminCustomers(filter);
  },

    async getAdminCustomerDetail(actor: AuthActorContext, customerId: string) {
    assertPermission(actor, PERMISSIONS.CUSTOMER_READ_ALL);
    assertInternalMfa(actor);
    const detail = await repo.getAdminCustomerDetail(customerId);
    if (!detail) throw NotFoundError('Customer not found');
    return detail;
  },

    async getDashboardAnalytics(actor: AuthActorContext, filter: { from?: string; to?: string; stateCode?: string; productSlug?: string }): Promise<AdminDashboardAnalyticsDto> {
    assertPermission(actor, PERMISSIONS.REPORT_READ);
    assertInternalMfa(actor);
    return repo.getDashboardAnalytics(filter);
  },

    async createSafeExport(actor: AuthActorContext, input: {
      exportType: 'LEADS' | 'APPLICATIONS' | 'SUPPORT_TICKETS' | 'AUDIT_LOGS';
      format: 'CSV' | 'JSON';
      filters?: Record<string, unknown>;
      requestId?: string;
    }): Promise<{ exportRecord: ReportExportDto; contentType: string; fileName: string; body: string }> {
    assertPermission(actor, PERMISSIONS.REPORT_EXPORT);
    assertInternalMfa(actor);

    const correlationId = input.requestId || crypto.randomUUID();
    const filters = input.filters ?? {};
    const { headers, rows } = await repo.queryExportRows(input.exportType, filters);

    const body =
      input.format === 'CSV' ? toSafeCsv(headers, rows) : JSON.stringify(rows, null, 2);
    const ext = input.format === 'CSV' ? 'csv' : 'json';
    const fileName = `utkarsh-${input.exportType.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.${ext}`;

    const exportRecord = await uow.runInTransaction(async (tx) => {
      const rec = await repo.insertReportExport(
        {
          requestedByUserId: actor.userId,
          exportType: input.exportType,
          format: input.format,
          filters,
          rowCount: rows.length,
          storageKey: fileName,
        },
        tx
      );
      await audit.record(
        {
          actorUserId: actor.userId,
          actorRoles: actor.roles,
          action: 'report.export_generated',
          entityType: 'REPORT_EXPORT',
          entityId: rec.id,
          requestId: correlationId,
          diffSummary: { exportType: input.exportType, format: input.format, rowCount: rows.length },
          outcome: 'SUCCESS',
        },
        tx
      );
      return rec;
    });

    return {
      exportRecord,
      contentType: input.format === 'CSV' ? 'text/csv; charset=utf-8' : 'application/json; charset=utf-8',
      fileName,
      body,
    };
  },

    async listReportExports(actor: AuthActorContext, limit: number, offset: number) {
    assertPermission(actor, PERMISSIONS.REPORT_READ);
    assertInternalMfa(actor);
    return repo.listReportExports(limit, offset);
  },

    async downloadExportById(actor: AuthActorContext, exportId: string, requestId?: string) {
    assertPermission(actor, PERMISSIONS.REPORT_EXPORT);
    assertInternalMfa(actor);

    const meta = await repo.findReportExportById(exportId);
    if (!meta) throw NotFoundError('Export job not found');

    const { headers, rows } = await repo.queryExportRows(
      meta.exportType as 'LEADS' | 'APPLICATIONS' | 'SUPPORT_TICKETS' | 'AUDIT_LOGS',
      meta.filters
    );
    const body = meta.format === 'CSV' ? toSafeCsv(headers, rows) : JSON.stringify(rows, null, 2);

    await audit.record({
      actorUserId: actor.userId,
      actorRoles: actor.roles,
      action: 'report.export_downloaded',
      entityType: 'REPORT_EXPORT',
      entityId: meta.id,
      requestId: requestId ?? null,
      outcome: 'SUCCESS',
    });

    return {
      meta,
      contentType: meta.format === 'CSV' ? 'text/csv; charset=utf-8' : 'application/json; charset=utf-8',
      fileName: `utkarsh-${meta.exportType.toLowerCase()}-${meta.id.slice(0, 8)}.${meta.format.toLowerCase()}`,
      body,
    };
  },

    async getSettingsOverview(actor: AuthActorContext) {
    assertPermission(actor, PERMISSIONS.SETTINGS_MANAGE);
    assertInternalMfa(actor);
    return repo.getAdminSettingsOverview();
  },

    async createProduct(actor: AuthActorContext, input: {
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
    }, requestId?: string) {
    assertPermission(actor, PERMISSIONS.SETTINGS_MANAGE);
    assertInternalMfa(actor);
    if (input.minAmountPaise >= input.maxAmountPaise) {
      throw BadInputError('minAmountPaise must be less than maxAmountPaise');
    }
    const correlationId = requestId || crypto.randomUUID();

    return uow.runInTransaction(async (tx) => {
      try {
        const res = await repo.createProductWithV1Form(input, tx);
        await audit.record(
          {
            actorUserId: actor.userId,
            actorRoles: actor.roles,
            action: 'settings.product_created',
            entityType: 'LOAN_PRODUCT',
            entityId: res.productId,
            requestId: correlationId,
            outcome: 'SUCCESS',
          },
          tx
        );
        return res;
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('unique') || msg.includes('duplicate')) {
          throw ConflictError('Product slug already exists');
        }
        throw err;
      }
    });
  },

    async publishFormVersion(actor: AuthActorContext, productVersionId: string, stepsSchema: Record<string, unknown>, requestId?: string) {
    assertPermission(actor, PERMISSIONS.SETTINGS_MANAGE);
    assertInternalMfa(actor);
    const correlationId = requestId || crypto.randomUUID();

    return uow.runInTransaction(async (tx) => {
      const res = await repo.publishNewFormVersion(productVersionId, stepsSchema, tx);
      await audit.record(
        {
          actorUserId: actor.userId,
          actorRoles: actor.roles,
          action: 'settings.form_published',
          entityType: 'FORM_VERSION',
          entityId: res.formVersionId,
          requestId: correlationId,
          diffSummary: { productVersionId, versionNumber: res.versionNumber },
          outcome: 'SUCCESS',
        },
        tx
      );
      return res;
    });
  },

    async updateIntegrationConfig(actor: AuthActorContext, provider: string, patch: { isEnabled?: boolean; mode?: string; nonSecretConfig?: Record<string, unknown> }, requestId?: string) {
    assertPermission(actor, PERMISSIONS.SETTINGS_MANAGE);
    assertInternalMfa(actor);
    const correlationId = requestId || crypto.randomUUID();

    // Prevent blindly enabling LIVE mode on restricted gateways from admin UI without env-backed credentials
    if (patch.mode === 'LIVE' && (provider === 'payment_gateway' || provider === 'document_storage')) {
      throw ForbiddenError(
        `Enabling LIVE mode for ${provider} requires verified server environment credentials and compliance release sign-off.`
      );
    }

    return uow.runInTransaction(async (tx) => {
      const updated = await repo.updateIntegrationConfig(provider, patch, tx);
      if (!updated) throw NotFoundError('Integration provider not found');

      await audit.record(
        {
          actorUserId: actor.userId,
          actorRoles: actor.roles,
          action: 'settings.integration_updated',
          entityType: 'INTEGRATION_CONFIG',
          entityId: provider,
          requestId: correlationId,
          diffSummary: patch as Record<string, unknown>,
          outcome: 'SUCCESS',
        },
        tx
      );
      return updated;
    });
  },

    async runRetentionMaintenance(actor: AuthActorContext, requestId?: string) {
    assertPermission(actor, PERMISSIONS.SETTINGS_MANAGE);
    assertInternalMfa(actor);
    const correlationId = requestId || crypto.randomUUID();

    return uow.runInTransaction(async (tx) => {
      const results = await repo.executeRetentionCleanup(tx);
      await audit.record(
        {
          actorUserId: actor.userId,
          actorRoles: actor.roles,
          action: 'settings.retention_executed',
          entityType: 'RETENTION_JOB',
          requestId: correlationId,
          diffSummary: { results },
          outcome: 'SUCCESS',
        },
        tx
      );
      return { results };
    });
  },
  };
}
