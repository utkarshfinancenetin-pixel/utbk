import type { ServerConfig } from '@utkarsh/config';
import type { ApiRepositories } from '../repositories/index.js';
import type { ApiServices } from '../services/index.js';
import { AdminApplicationsController } from './admin-applications.controller.js';
import { AdminLeadsController } from './admin-leads.controller.js';
import { AdminStaffAllocationController } from './admin-staff-allocation.controller.js';
import { AuthController } from './auth.controller.js';
import { CatalogController } from './catalog.controller.js';
import { CustomerApplicationsController } from './customer-applications.controller.js';
import { HealthController } from './health.controller.js';
import { PaymentsReportingController } from './payments-reporting.controller.js';
import { PublicController } from './public.controller.js';
import { StaffOpsController } from './staff-ops.controller.js';
import { SupportPrivacyController } from './support-privacy.controller.js';
import { WebhooksController } from './webhooks.controller.js';

export * from './health.controller.js';
export * from './catalog.controller.js';
export * from './auth.controller.js';
export * from './public.controller.js';
export * from './webhooks.controller.js';
export * from './admin-leads.controller.js';
export * from './admin-staff-allocation.controller.js';
export * from './staff-ops.controller.js';
export * from './customer-applications.controller.js';
export * from './admin-applications.controller.js';
export * from './support-privacy.controller.js';
export * from './payments-reporting.controller.js';

export interface ApiControllers {
  health: HealthController;
  catalog: CatalogController;
  auth: AuthController;
  publicController: PublicController;
  webhooks: WebhooksController;
  adminLeads: AdminLeadsController;
  adminStaffAllocation: AdminStaffAllocationController;
  staffOps: StaffOpsController;
  customerApplications: CustomerApplicationsController;
  adminApplications: AdminApplicationsController;
  supportPrivacy: SupportPrivacyController;
  paymentsReporting: PaymentsReportingController;
}

export function createApiControllers(
  config: ServerConfig,
  repos: ApiRepositories,
  services: ApiServices
): ApiControllers {
  return {
    health: HealthController(config, services.healthService),
    catalog: CatalogController(
      services.catalogService,
      services.applicationsService
    ),
    auth: AuthController(config, services.identityService),
    publicController: PublicController(
      services.leadsService,
      services.supportService
    ),
    webhooks: WebhooksController(services.webhookService),
    adminLeads: AdminLeadsController(services.leadsService, repos.auditRepo),
    adminStaffAllocation: AdminStaffAllocationController(
      config,
      services.staffService,
      services.allocationService,
      services.tasksOpsService
    ),
    staffOps: StaffOpsController(
      config,
      services.leadsService,
      services.tasksOpsService
    ),
    customerApplications: CustomerApplicationsController(
      services.applicationsService,
      services.storageProvider
    ),
    adminApplications: AdminApplicationsController(
      services.applicationsService,
      services.storageProvider
    ),
    supportPrivacy: SupportPrivacyController(
      services.supportService,
      services.privacyCommsService
    ),
    paymentsReporting: PaymentsReportingController(
      services.paymentsReportingService
    ),
  };
}
