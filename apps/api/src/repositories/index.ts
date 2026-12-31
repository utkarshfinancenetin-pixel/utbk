import {
  PrismaAllocationRepository,
  PrismaApplicationsRepository,
  PrismaAuditRepository,
  PrismaCatalogRepository,
  PrismaIdentityRepository,
  PrismaLeadsRepository,
  PrismaNotificationsRepository,
  PrismaOutboxRepository,
  PrismaPaymentsReportingRepository,
  PrismaPrivacyCommsRepository,
  PrismaStaffRepository,
  PrismaSupportRepository,
  PrismaTasksRepository,
  PrismaUnitOfWork,
  PrismaWebhookInboxRepository,
  type PrismaClient,
} from '@utkarsh/db';
import type { Redis } from 'ioredis';
import { HealthRepository } from './health.repository.js';

export { HealthRepository };
export { PrismaCatalogRepository, PrismaWebhookInboxRepository };

export interface ApiRepositories {
  uow: PrismaUnitOfWork;
  outboxRepo: PrismaOutboxRepository;
  auditRepo: PrismaAuditRepository;
  identityRepo: PrismaIdentityRepository;
  leadsRepo: PrismaLeadsRepository;
  staffRepo: PrismaStaffRepository;
  allocationRepo: PrismaAllocationRepository;
  tasksRepo: PrismaTasksRepository;
  notificationsRepo: PrismaNotificationsRepository;
  applicationsRepo: PrismaApplicationsRepository;
  supportRepo: PrismaSupportRepository;
  privacyCommsRepo: PrismaPrivacyCommsRepository;
  paymentsReportingRepo: PrismaPaymentsReportingRepository;
  catalogRepo: PrismaCatalogRepository;
  webhookInboxRepo: PrismaWebhookInboxRepository;
  healthRepo: HealthRepository;
}

export function createApiRepositories(
  prisma: PrismaClient,
  redis: Redis
): ApiRepositories {
  return {
    uow: PrismaUnitOfWork(prisma),
    outboxRepo: PrismaOutboxRepository(prisma),
    auditRepo: PrismaAuditRepository(prisma),
    identityRepo: PrismaIdentityRepository(prisma),
    leadsRepo: PrismaLeadsRepository(prisma),
    staffRepo: PrismaStaffRepository(prisma),
    allocationRepo: PrismaAllocationRepository(prisma),
    tasksRepo: PrismaTasksRepository(prisma),
    notificationsRepo: PrismaNotificationsRepository(prisma),
    applicationsRepo: PrismaApplicationsRepository(prisma),
    supportRepo: PrismaSupportRepository(prisma),
    privacyCommsRepo: PrismaPrivacyCommsRepository(prisma),
    paymentsReportingRepo: PrismaPaymentsReportingRepository(prisma),
    catalogRepo: PrismaCatalogRepository(prisma),
    webhookInboxRepo: PrismaWebhookInboxRepository(prisma),
    healthRepo: HealthRepository(prisma, redis),
  };
}
