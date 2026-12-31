import { HTTP_STATUS } from '../constants/index.js';
import { asyncHandler } from '../errors/index.js';
import { sendSuccess } from '../middleware/index.js';
import type { MetaWebhookPayload, WebhookService } from '../services/index.js';

export type WebhooksController = ReturnType<typeof WebhooksController>;

export function WebhooksController(
  webhookService: WebhookService
) {
  return {
    verifyMeta: asyncHandler(async (req, res) => {
    const challenge = webhookService.verifyMetaChallenge({
      mode: typeof req.query['hub.mode'] === 'string' ? req.query['hub.mode'] : undefined,
      verifyToken:
        typeof req.query['hub.verify_token'] === 'string'
          ? req.query['hub.verify_token']
          : undefined,
      challenge:
        typeof req.query['hub.challenge'] === 'string'
          ? req.query['hub.challenge']
          : undefined,
    });
    res.status(HTTP_STATUS.OK).send(challenge);
  }),

    ingestMeta: asyncHandler(async (req, res) => {
    const rawBody =
      req.rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}), 'utf8');
    const result = await webhookService.ingestMetaLeadAds({
      rawBody,
      signature: req.header('x-hub-signature-256'),
      payload: req.body as MetaWebhookPayload,
      requestId: req.requestId,
    });
    sendSuccess(req, res, result, HTTP_STATUS.OK);
  }),

    ingestPayment: asyncHandler(async (req, res) => {
    const rawBody =
      req.rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}), 'utf8');
    const result = await webhookService.processPaymentWebhook({
      provider: String(req.params.provider),
      rawBody,
      signature: req.header('x-payment-signature'),
      payload: req.body,
      requestId: req.requestId,
    });
    sendSuccess(req, res, result, HTTP_STATUS.OK);
  }),
  };
}
