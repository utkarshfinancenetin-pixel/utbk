import express, { type Router } from 'express';
import type { WebhooksController } from '../../controllers/index.js';
import { validateRequest } from '../../middleware/index.js';
import {
  metaWebhookIngestSchema,
  metaWebhookVerifySchema,
  paymentWebhookSchema,
} from '../../schemas/index.js';

export function createWebhooksRouter(controller: WebhooksController): Router {
  const router = express.Router();

  router.get(
    '/webhooks/meta',
    validateRequest(metaWebhookVerifySchema),
    controller.verifyMeta
  );
  router.post(
    '/webhooks/meta',
    validateRequest(metaWebhookIngestSchema),
    controller.ingestMeta
  );
  router.post(
    '/webhooks/payments/:provider',
    validateRequest(paymentWebhookSchema),
    controller.ingestPayment
  );

  return router;
}
