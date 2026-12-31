import express, { type Router } from 'express';
import type { Redis } from 'ioredis';
import type { ServerConfig } from '@utkarsh/config';
import type { ApiControllers } from '../../controllers/index.js';
import { createAuthMiddleware, requireCsrf } from '../../middleware/index.js';
import type { ApiRepositories } from '../../repositories/index.js';
import { createAdminApplicationsRouter } from './admin-applications.routes.js';
import { createAdminLeadsRouter } from './admin-leads.routes.js';
import { createAdminStaffAllocationRouter } from './admin-staff-allocation.routes.js';
import { createAuthRouter } from './auth.routes.js';
import { createCatalogRouter } from './catalog.routes.js';
import { createCustomerApplicationsRouter } from './customer-applications.routes.js';
import { createHealthRouter } from './health.routes.js';
import { createPaymentsReportingRouter } from './payments-reporting.routes.js';
import { createPublicRouter } from './public.routes.js';
import { createStaffOpsRouter } from './staff-ops.routes.js';
import { createSupportPrivacyRouter } from './support-privacy.routes.js';
import { createWebhooksRouter } from './webhooks.routes.js';

export function createV1Router(deps: {
  config: ServerConfig;
  redis: Redis;
  repos: ApiRepositories;
  controllers: ApiControllers;
}): Router {
  const { config, redis, repos, controllers } = deps;
  const v1 = express.Router();

  // Public & webhook routes (unauthenticated; rate-limited / signature-verified)
  v1.use(createHealthRouter(controllers.health));
  v1.use(createCatalogRouter(controllers.catalog));
  v1.use(createWebhooksRouter(controllers.webhooks));
  v1.use(createPublicRouter(redis, controllers.publicController));

  // Populate actor context & enforce CSRF on cookie-authenticated mutations
  v1.use(createAuthMiddleware(config, repos.identityRepo));
  v1.use(requireCsrf(repos.identityRepo));

  // Auth, Customer, Staff & Admin routers
  v1.use(createAuthRouter(config, redis, controllers.auth));
  v1.use(createCustomerApplicationsRouter(controllers.customerApplications));
  v1.use(createAdminLeadsRouter(controllers.adminLeads));
  v1.use(createAdminStaffAllocationRouter(controllers.adminStaffAllocation));
  v1.use(createStaffOpsRouter(controllers.staffOps));
  v1.use(createAdminApplicationsRouter(controllers.adminApplications));
  v1.use(createSupportPrivacyRouter(controllers.supportPrivacy));
  v1.use(createPaymentsReportingRouter(controllers.paymentsReporting));

  return v1;
}
