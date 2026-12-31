import express, { type Router } from 'express';
import type { HealthController } from '../../controllers/index.js';

export function createHealthRouter(controller: HealthController): Router {
  const router = express.Router();

  router.get('/health/live', controller.live);
  router.get('/health/ready', controller.ready);
  router.get('/openapi.json', controller.openApi);

  return router;
}
