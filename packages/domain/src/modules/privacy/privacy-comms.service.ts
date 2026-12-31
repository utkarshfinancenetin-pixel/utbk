import crypto from 'node:crypto';
import { CONSENT_PURPOSES, OUTBOX_EVENT_TYPES, PERMISSIONS } from '@utkarsh/contracts';
import {
  BadInputError,
  ForbiddenError,
  NotFoundError,
} from '../../shared/errors.js';
import {
  assertInternalMfa,
  assertPermission,
  type AuthActorContext,
} from '../../shared/rbac.js';
import { buildOutboxEvent } from '../../shared/state-machines.js';
import type { AuditRepositoryPort, UnitOfWork } from '../../shared/ports.js';
import type { OutboxStorePort } from '../identity/identity.ports.js';
import type {
  CommunicationTemplateRecord,
  ConsentVersionItem,
  DeliveryAttemptRecord,
  PrivacyCommsRepositoryPort,
  PrivacyRequestRecord,
  PrivacyRequestStatus,
  PrivacyRequestType,
} from './privacy-comms.ports.js';

export type PrivacyAndCommsService = ReturnType<typeof PrivacyAndCommsService>;

export function PrivacyAndCommsService(
  uow: UnitOfWork,
  repo: PrivacyCommsRepositoryPort,
  outbox: OutboxStorePort,
  audit: AuditRepositoryPort
) {
  return {
    async getCustomerConsentsAndPreferences(actor: AuthActorContext): Promise<{
    preferredLanguage: string;
    marketingOptIn: boolean;
    consents: ConsentVersionItem[];
  }> {
    assertPermission(actor, PERMISSIONS.APPLICATION_READ_OWN);
    const customer = await repo.getCustomerProfileByUserId(actor.userId);
    if (!customer) throw NotFoundError('Customer profile not found');

    const consents = await repo.listCustomerConsents(customer.customerId);
    return {
      preferredLanguage: customer.preferredLanguage,
      marketingOptIn: customer.marketingOptIn,
      consents,
    };
  },

    async updatePreferences(actor: AuthActorContext, input: { preferredLanguage?: 'en' | 'hi' | 'gu' | 'mr'; marketingOptIn?: boolean }, ipAddress?: string | null, requestId?: string): Promise<{ preferredLanguage: string; marketingOptIn: boolean }> {
    assertPermission(actor, PERMISSIONS.APPLICATION_READ_OWN);
    const correlationId = requestId || crypto.randomUUID();

    return uow.runInTransaction(async (tx) => {
      const customer = await repo.getCustomerProfileByUserId(actor.userId, tx);
      if (!customer) throw NotFoundError('Customer profile not found');

      await repo.updateCustomerPreferences(customer.customerId, input, tx);
      if (typeof input.marketingOptIn === 'boolean') {
        await repo.recordConsentAction(
          {
            customerId: customer.customerId,
            purpose: 'MARKETING_UPDATES',
            granted: input.marketingOptIn,
            source: 'CUSTOMER_PRIVACY_PORTAL',
            ipAddress: ipAddress ?? null,
          },
          tx
        );
        if (!input.marketingOptIn) {
          await repo.suppressLinkedLeadMarketing(customer.customerId, tx);
        }
        await outbox.enqueue(
          buildOutboxEvent({
            eventType: input.marketingOptIn
              ? OUTBOX_EVENT_TYPES.CONSENT_GRANTED
              : OUTBOX_EVENT_TYPES.CONSENT_REVOKED,
            aggregateType: 'CUSTOMER',
            aggregateId: customer.customerId,
            aggregateVersion: 1,
            correlationId,
            actorId: actor.userId,
            actorType: 'USER',
            payload: { purpose: 'MARKETING_UPDATES', granted: input.marketingOptIn },
          }),
          tx
        );
      }

      return {
        preferredLanguage: input.preferredLanguage ?? customer.preferredLanguage,
        marketingOptIn:
          typeof input.marketingOptIn === 'boolean' ? input.marketingOptIn : customer.marketingOptIn,
      };
    });
  },

    async revokeConsent(actor: AuthActorContext, purpose: string, reason?: string, ipAddress?: string | null, requestId?: string): Promise<{ purpose: string; revoked: boolean }> {
    assertPermission(actor, PERMISSIONS.APPLICATION_READ_OWN);
    const normalizedPurpose = purpose.trim().toUpperCase();
    if (!CONSENT_PURPOSES.includes(normalizedPurpose as (typeof CONSENT_PURPOSES)[number])) {
      throw BadInputError('Unsupported consent purpose');
    }
    const correlationId = requestId || crypto.randomUUID();

    await uow.runInTransaction(async (tx) => {
      const customer = await repo.getCustomerProfileByUserId(actor.userId, tx);
      if (!customer) throw NotFoundError('Customer profile not found');

      await repo.recordConsentAction(
        {
          customerId: customer.customerId,
          purpose: normalizedPurpose,
          granted: false,
          source: 'CUSTOMER_REVOCATION',
          ipAddress: ipAddress ?? null,
          reason: reason ?? null,
        },
        tx
      );

      if (normalizedPurpose === 'MARKETING_UPDATES' || normalizedPurpose === 'LEAD_CONTACT') {
        await repo.suppressLinkedLeadMarketing(customer.customerId, tx);
        if (normalizedPurpose === 'MARKETING_UPDATES') {
          await repo.updateCustomerPreferences(customer.customerId, { marketingOptIn: false }, tx);
        }
      }

      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.CONSENT_REVOKED,
          aggregateType: 'CUSTOMER',
          aggregateId: customer.customerId,
          aggregateVersion: 1,
          correlationId,
          actorId: actor.userId,
          actorType: 'USER',
          payload: { purpose: normalizedPurpose },
        }),
        tx
      );

      await audit.record(
        {
          actorUserId: actor.userId,
          actorRoles: actor.roles,
          action: 'privacy.consent_revoked',
          entityType: 'CUSTOMER',
          entityId: customer.customerId,
          requestId: correlationId,
          reason: reason ?? normalizedPurpose,
          outcome: 'SUCCESS',
        },
        tx
      );
    });

    return { purpose: normalizedPurpose, revoked: true };
  },

    async createCustomerPrivacyRequest(actor: AuthActorContext, input: { requestType: PrivacyRequestType; details: string }, requestId?: string): Promise<PrivacyRequestRecord> {
    assertPermission(actor, PERMISSIONS.APPLICATION_READ_OWN);
    if (!input.details.trim()) {
      throw BadInputError('Details explaining your privacy request are required');
    }
    const correlationId = requestId || crypto.randomUUID();

    return uow.runInTransaction(async (tx) => {
      const customer = await repo.getCustomerProfileByUserId(actor.userId, tx);
      if (!customer) throw NotFoundError('Customer profile not found');

      const record = await repo.createPrivacyRequest(
        {
          customerId: customer.customerId,
          requestType: input.requestType,
          details: input.details.trim(),
        },
        tx
      );

      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.PRIVACY_REQUESTED,
          aggregateType: 'PRIVACY_REQUEST',
          aggregateId: record.id,
          aggregateVersion: 1,
          correlationId,
          actorId: actor.userId,
          actorType: 'USER',
          payload: {
            referenceCode: record.referenceCode,
            requestType: record.requestType,
          },
        }),
        tx
      );

      await audit.record(
        {
          actorUserId: actor.userId,
          actorRoles: actor.roles,
          action: 'privacy.request_submitted',
          entityType: 'PRIVACY_REQUEST',
          entityId: record.id,
          requestId: correlationId,
          outcome: 'SUCCESS',
        },
        tx
      );

      return record;
    });
  },

    async listCustomerPrivacyRequests(actor: AuthActorContext, limit: number, offset: number): Promise<{ items: PrivacyRequestRecord[]; total: number }> {
    assertPermission(actor, PERMISSIONS.APPLICATION_READ_OWN);
    const customer = await repo.getCustomerProfileByUserId(actor.userId);
    if (!customer) return { items: [], total: 0 };
    return repo.listPrivacyRequests({ customerId: customer.customerId, limit, offset });
  },

    async listAdminPrivacyRequests(actor: AuthActorContext, filter: { status?: PrivacyRequestStatus; limit: number; offset: number }): Promise<{ items: PrivacyRequestRecord[]; total: number }> {
    assertPermission(actor, PERMISSIONS.PRIVACY_MANAGE);
    assertInternalMfa(actor);
    return repo.listPrivacyRequests(filter);
  },

    async processPrivacyRequest(actor: AuthActorContext, id: string, input: { status: 'IN_REVIEW' | 'COMPLETED' | 'REJECTED'; resolutionNote: string }, requestId?: string): Promise<PrivacyRequestRecord> {
    assertPermission(actor, PERMISSIONS.PRIVACY_MANAGE);
    assertInternalMfa(actor);
    if (!input.resolutionNote.trim()) {
      throw BadInputError('Resolution note is required when updating privacy requests');
    }
    const correlationId = requestId || crypto.randomUUID();

    return uow.runInTransaction(async (tx) => {
      const existing = await repo.findPrivacyRequestById(id, tx);
      if (!existing) throw NotFoundError('Privacy request not found');
      if (existing.status === 'COMPLETED' || existing.status === 'REJECTED') {
        throw ForbiddenError('Completed or rejected privacy requests cannot be altered');
      }

      const updated = await repo.updatePrivacyRequest(
        id,
        {
          status: input.status,
          resolutionNote: input.resolutionNote.trim(),
          resolvedByUserId: actor.userId,
        },
        tx
      );
      if (!updated) throw NotFoundError('Privacy request not found');

      await audit.record(
        {
          actorUserId: actor.userId,
          actorRoles: actor.roles,
          action: 'privacy.request_processed',
          entityType: 'PRIVACY_REQUEST',
          entityId: id,
          requestId: correlationId,
          reason: input.resolutionNote.trim(),
          diffSummary: { from: existing.status, to: input.status },
          outcome: 'SUCCESS',
        },
        tx
      );

      return updated;
    });
  },

    async listCommunicationSettings(actor: AuthActorContext, filter: { channel?: string; status?: string; limit: number; offset: number }): Promise<{
    templates: CommunicationTemplateRecord[];
    deliveries: { items: DeliveryAttemptRecord[]; total: number };
  }> {
    assertPermission(actor, PERMISSIONS.SETTINGS_MANAGE);
    assertInternalMfa(actor);
    const [templates, deliveries] = await Promise.all([
      repo.listCommunicationTemplates(),
      repo.listDeliveryAttempts(filter),
    ]);
    return { templates, deliveries };
  },

    async updateCommunicationTemplate(actor: AuthActorContext, templateId: string, patch: {
      subject?: string | null;
      bodyTemplate?: string;
      externalTemplateId?: string | null;
      status?: 'DRAFT' | 'APPROVED' | 'ARCHIVED';
    }, requestId?: string): Promise<CommunicationTemplateRecord> {
    assertPermission(actor, PERMISSIONS.SETTINGS_MANAGE);
    assertInternalMfa(actor);
    const correlationId = requestId || crypto.randomUUID();

    return uow.runInTransaction(async (tx) => {
      const updated = await repo.updateCommunicationTemplate(templateId, patch, tx);
      if (!updated) throw NotFoundError('Communication template not found');

      await audit.record(
        {
          actorUserId: actor.userId,
          actorRoles: actor.roles,
          action: 'communications.template_updated',
          entityType: 'COMMUNICATION_TEMPLATE',
          entityId: templateId,
          requestId: correlationId,
          outcome: 'SUCCESS',
        },
        tx
      );

      return updated;
    });
  },
  };
}
