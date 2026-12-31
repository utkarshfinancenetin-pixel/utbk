import type { ServerConfig } from '@utkarsh/config';
import type { LeadsService, PaymentsAndReportingService } from '@utkarsh/domain';
import {
  DisabledPaymentGatewayAdapter,
  SandboxPaymentGatewayAdapter,
  verifyMetaWebhookSignature,
  type MetaLeadAdsClient,
} from '@utkarsh/integrations';
import { ForbiddenError } from '../errors/index.js';
import type { PrismaWebhookInboxRepository } from '../repositories/index.js';

export interface MetaWebhookPayload {
  entry?: Array<{
    id?: string;
    changes?: Array<{
      field?: string;
      value?: {
        leadgen_id?: string;
        form_id?: string;
        ad_id?: string;
        adgroup_id?: string;
        campaign_id?: string;
      };
    }>;
  }>;
}

export type WebhookService = ReturnType<typeof WebhookService>;

export function WebhookService(
  config: ServerConfig,
  webhookInboxRepo: PrismaWebhookInboxRepository,
  leadsService: LeadsService,
  metaClient: MetaLeadAdsClient,
  paymentsReportingService: PaymentsAndReportingService
) {
  return {
    verifyMetaChallenge(query: {
    mode?: string;
    verifyToken?: string;
    challenge?: string;
  }): string {
    if (
      query.mode === 'subscribe' &&
      config.meta.webhookVerifyToken &&
      query.verifyToken === config.meta.webhookVerifyToken &&
      typeof query.challenge === 'string'
    ) {
      return query.challenge;
    }
    throw ForbiddenError('Forbidden');
  },

    async ingestMetaLeadAds(input: {
    rawBody: Buffer;
    signature: string | undefined;
    payload: MetaWebhookPayload;
    requestId: string;
  }): Promise<{ accepted: boolean; processedLeads: string[] }> {
    if (
      !verifyMetaWebhookSignature(
        input.rawBody,
        input.signature,
        config.meta.appSecret
      )
    ) {
      throw ForbiddenError('Invalid Meta webhook signature');
    }

    const processedLeads: string[] = [];

    for (const entry of input.payload.entry ?? []) {
      for (const change of entry.changes ?? []) {
        if (change.field !== 'leadgen' || !change.value?.leadgen_id) continue;
        const leadgenId = change.value.leadgen_id;

        const isNew = await webhookInboxRepo.recordReceivedIfNew(
          'meta_lead_ads',
          leadgenId,
          'leadgen',
          {
            formId: change.value.form_id ?? null,
            adId: change.value.ad_id ?? null,
          }
        );

        if (!isNew) {
          continue; // Deduplicated replay
        }

        const fetched = await metaClient.fetchLeadById(leadgenId);
        if (fetched && fetched.phone) {
          const created = await leadsService.createLead({
            fullName: fetched.fullName || 'Meta Lead Applicant',
            phone: fetched.phone,
            email: fetched.email ?? null,
            product: fetched.productSlug ?? null,
            requestedAmountRupees: fetched.requestedAmountRupees ?? null,
            city: fetched.city ?? null,
            source: 'META_ADS',
            sourceExternalId: leadgenId,
            campaignId: fetched.campaignId ?? change.value.campaign_id ?? null,
            adsetId: fetched.adsetId ?? change.value.adgroup_id ?? null,
            adId: fetched.adId ?? change.value.ad_id ?? null,
            formId: fetched.formId ?? change.value.form_id ?? null,
            consentContact: true,
            consentMarketing: false,
            requestId: input.requestId,
          });
          processedLeads.push(created.lead.referenceCode);
        }

        await webhookInboxRepo.markProcessed('meta_lead_ads', leadgenId);
      }
    }

    return { accepted: true, processedLeads };
  },

    async processPaymentWebhook(input: {
    provider: string;
    rawBody: Buffer;
    signature: string | undefined;
    payload: {
      eventId: string;
      orderId: string;
      transactionId: string;
      amountPaise: number;
      currency: string;
      status: 'SUCCESS_VERIFIED' | 'FAILED' | 'REFUNDED';
      accountRefMasked?: string;
    };
    requestId: string;
  }) {
    if (
      !config.features.customerPaymentCollection ||
      config.payment.provider === 'disabled'
    ) {
      throw ForbiddenError(
        'Payment webhook rejected: FEATURE_CUSTOMER_PAYMENT_COLLECTION is disabled.'
      );
    }

    const adapter =
      config.payment.provider === 'sandbox' ||
      config.payment.provider === 'razorpay'
        ? SandboxPaymentGatewayAdapter(
            config.payment.webhookSecret,
            input.provider
          )
        : DisabledPaymentGatewayAdapter();

    if (!adapter.verifyWebhookSignature(input.rawBody, input.signature)) {
      throw ForbiddenError('Invalid payment webhook signature');
    }

    return paymentsReportingService.handleVerifiedPaymentWebhook({
      provider: input.provider,
      externalEventId: input.payload.eventId,
      providerOrderId: input.payload.orderId,
      providerTransactionId: input.payload.transactionId,
      amountPaise: input.payload.amountPaise,
      currency: input.payload.currency,
      targetStatus: input.payload.status,
      accountRefMasked: input.payload.accountRefMasked,
      requestId: input.requestId,
    });
  },
  };
}
