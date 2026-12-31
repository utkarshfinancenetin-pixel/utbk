import { z } from 'zod';
import { PAYMENT_WEBHOOK_STATUSES } from '@utkarsh/contracts';

export const metaWebhookVerifySchema = {
  query: z.object({
    'hub.mode': z.string().optional(),
    'hub.verify_token': z.string().optional(),
    'hub.challenge': z.string().optional(),
  }),
};

export const metaWebhookIngestSchema = {
  body: z.object({
    entry: z
      .array(
        z.object({
          id: z.string().optional(),
          changes: z
            .array(
              z.object({
                field: z.string().optional(),
                value: z
                  .object({
                    leadgen_id: z.string().optional(),
                    form_id: z.string().optional(),
                    ad_id: z.string().optional(),
                    adgroup_id: z.string().optional(),
                    campaign_id: z.string().optional(),
                  })
                  .optional(),
              })
            )
            .optional(),
        })
      )
      .optional(),
  }),
};

export const paymentWebhookSchema = {
  params: z.object({
    provider: z.string().trim().min(2).max(40),
  }),
  body: z.object({
    eventId: z.string().trim().min(2).max(160),
    orderId: z.string().trim().min(2).max(160),
    transactionId: z.string().trim().min(2).max(160),
    amountPaise: z.number().int().min(0),
    currency: z.string().trim().length(3).default('INR'),
    status: z.enum(PAYMENT_WEBHOOK_STATUSES),
    accountRefMasked: z.string().trim().max(80).optional(),
  }),
};
