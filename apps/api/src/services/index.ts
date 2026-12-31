import type { ServerConfig } from '@utkarsh/config';
import {
  AllocationService,
  ApplicationsService,
  IdentityService,
  LeadsService,
  PaymentsAndReportingService,
  PrivacyAndCommsService,
  StaffService,
  SupportService,
  TasksAndStaffOpsService,
} from '@utkarsh/domain';
import {
  GraphMetaLeadAdsClient,
  MockDocumentStorageProvider,
  S3DocumentStorageProvider,
  SandboxMetaLeadAdsClient,
  type DocumentStorageProvider,
  type MetaLeadAdsClient,
} from '@utkarsh/integrations';
import type { ApiRepositories } from '../repositories/index.js';
import { CatalogService } from './catalog.service.js';
import { HealthService } from './health.service.js';
import { WebhookService } from './webhook.service.js';

export { CatalogService, HealthService, WebhookService };
export type { MetaWebhookPayload } from './webhook.service.js';

export interface ApiServices {
  identityService: IdentityService;
  leadsService: LeadsService;
  staffService: StaffService;
  allocationService: AllocationService;
  tasksOpsService: TasksAndStaffOpsService;
  applicationsService: ApplicationsService;
  supportService: SupportService;
  privacyCommsService: PrivacyAndCommsService;
  paymentsReportingService: PaymentsAndReportingService;
  catalogService: CatalogService;
  healthService: HealthService;
  webhookService: WebhookService;
  storageProvider: DocumentStorageProvider;
}

export function createApiServices(
  config: ServerConfig,
  repos: ApiRepositories,
  overrides?: {
    metaClient?: MetaLeadAdsClient;
    storageProvider?: DocumentStorageProvider;
  }
): ApiServices {
  const identityService = IdentityService(
    repos.uow,
    repos.identityRepo,
    repos.outboxRepo,
    repos.auditRepo,
    {
      nodeEnv: config.nodeEnv,
      sessionSecret: config.auth.sessionSecret,
      mfaEncryptionKey: config.auth.mfaEncryptionKey,
      tokenIssuer: config.auth.tokenIssuer,
      tokenAudience: config.auth.tokenAudience,
      otpPepper: config.auth.otpPepper,
      accessTtlSeconds: config.auth.accessTtlSeconds,
      refreshTtlSeconds: config.auth.refreshTtlSeconds,
    }
  );

  const leadsService = LeadsService(
    repos.uow,
    repos.leadsRepo,
    repos.outboxRepo,
    repos.auditRepo
  );

  const staffService = StaffService(
    repos.uow,
    repos.staffRepo,
    repos.identityRepo,
    repos.outboxRepo,
    repos.auditRepo,
    config.appUrl,
    config.nodeEnv === 'production'
  );

  const allocationService = AllocationService(
    repos.uow,
    repos.allocationRepo,
    repos.outboxRepo,
    repos.auditRepo
  );

  const tasksOpsService = TasksAndStaffOpsService(
    repos.uow,
    repos.tasksRepo,
    repos.leadsRepo,
    repos.notificationsRepo,
    repos.outboxRepo,
    repos.auditRepo
  );

  const applicationsService = ApplicationsService(
    repos.uow,
    repos.applicationsRepo,
    repos.outboxRepo,
    repos.auditRepo,
    {
      sensitiveDocuments: config.features.sensitiveDocuments,
      lenderHandoff: config.features.lenderHandoff,
    }
  );

  const supportService = SupportService(
    repos.uow,
    repos.supportRepo,
    repos.outboxRepo,
    repos.auditRepo
  );

  const privacyCommsService = PrivacyAndCommsService(
    repos.uow,
    repos.privacyCommsRepo,
    repos.outboxRepo,
    repos.auditRepo
  );

  const paymentsReportingService = PaymentsAndReportingService(
    repos.uow,
    repos.paymentsReportingRepo,
    repos.outboxRepo,
    repos.auditRepo,
    {
      customerPaymentCollection: config.features.customerPaymentCollection,
      lenderHandoff: config.features.lenderHandoff,
      paymentProvider: config.payment.provider,
    }
  );

  const metaClient =
    overrides?.metaClient ??
    (config.meta.accessToken
      ? GraphMetaLeadAdsClient(config.meta.accessToken)
      : SandboxMetaLeadAdsClient());

  const storageProvider =
    overrides?.storageProvider ??
    (config.storage.provider === 's3' &&
    config.storage.bucket &&
    config.storage.s3AccessKeyId &&
    config.storage.s3SecretAccessKey
      ? S3DocumentStorageProvider({
          bucket: config.storage.bucket,
          region: config.storage.region,
          accessKeyId: config.storage.s3AccessKeyId,
          secretAccessKey: config.storage.s3SecretAccessKey,
          ...(config.storage.s3Endpoint ? { endpoint: config.storage.s3Endpoint } : {}),
        })
      : MockDocumentStorageProvider());

  const healthService = HealthService(config, repos.healthRepo);
  const catalogService = CatalogService(config, repos.catalogRepo);
  const webhookService = WebhookService(
    config,
    repos.webhookInboxRepo,
    leadsService,
    metaClient,
    paymentsReportingService
  );

  return {
    identityService,
    leadsService,
    staffService,
    allocationService,
    tasksOpsService,
    applicationsService,
    supportService,
    privacyCommsService,
    paymentsReportingService,
    catalogService,
    healthService,
    webhookService,
    storageProvider,
  };
}
