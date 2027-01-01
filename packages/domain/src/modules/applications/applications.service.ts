import crypto from 'node:crypto';
import {
  ALLOWED_DOCUMENT_MIMES,
  FORBIDDEN_APPLICATION_FIELDS,
  OUTBOX_EVENT_TYPES,
  PERMISSIONS,
  PROTECTED_DECISION_STATUSES,
  REQUIRED_APPLICATION_STEPS,
  REQUIRED_COMPLETENESS_STEPS,
  rupeesToPaise,
  type ApplicationStatus,
  type DocumentStatus,
} from '@utkarsh/contracts';
import {
  ApplicationErrors,
  BadInputError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../shared/errors.js';
import {
  assertInternalMfa,
  assertPermission,
  hasPermission,
  type AuthActorContext,
} from '../../shared/rbac.js';
import {
  assertApplicationTransition,
  assertDocumentTransition,
  buildOutboxEvent,
  getCustomerApplicationStatusInfo,
} from '../../shared/state-machines.js';
import type { AuditRepositoryPort, UnitOfWork } from '../../shared/ports.js';
import type { OutboxStorePort } from '../identity/identity.ports.js';
import type {
  ApplicationDetailRecord,
  ApplicationRecord,
  ApplicationRepositoryPort,
} from './applications.ports.js';

export interface ApplicationsFeatureFlags {
  sensitiveDocuments: boolean;
  lenderHandoff: boolean;
}

export function calculateFormCompleteness(completedKeys: Set<string>): number {
  let done = 0;
  for (const k of REQUIRED_COMPLETENESS_STEPS) {
    if (completedKeys.has(k)) done += 1;
  }
  return Math.round((done / REQUIRED_COMPLETENESS_STEPS.length) * 100);
}

export type ApplicationsService = ReturnType<typeof ApplicationsService>;

export function ApplicationsService(
  uow: UnitOfWork,
  repo: ApplicationRepositoryPort,
  outbox: OutboxStorePort,
  audit: AuditRepositoryPort,
  featureFlags: ApplicationsFeatureFlags
) {
  return {
    async getProductForm(slugOrId: string) {
    const form = await repo.getProductFormBySlugOrId(slugOrId);
    if (!form) throw NotFoundError('Loan product form not found');
    return form;
  },

    async getLocationsStates() {
    return repo.listLocationsStates();
  },

    async getLocationDistricts(stateCode: string) {
    return repo.listLocationDistricts(stateCode.toUpperCase());
  },

    async getLocationCities(districtId: string) {
    return repo.listLocationCities(districtId);
  },

    async searchPincodes(search: string) {
    if (!search || search.trim().length < 2) return [];
    return repo.searchPincodes(search.trim());
  },

    async getCustomerDashboard(actor: AuthActorContext) {
    assertPermission(actor, PERMISSIONS.APPLICATION_READ_OWN);
    if (!actor.customerId) throw ForbiddenError('Customer profile required');

    const { items } = await repo.listApplications({
      customerId: actor.customerId,
      limit: 20,
      offset: 0,
    });

    const enriched = items.map((app) => ({
      ...app,
      displayInfo: getCustomerApplicationStatusInfo(app.status),
    }));

    const activeCount = enriched.filter((a) => !['WITHDRAWN', 'CLOSED'].includes(a.status)).length;
    const actionPendingCount = enriched.filter((a) => a.status === 'DOCUMENTS_REQUIRED' || a.status === 'DRAFT').length;

    return {
      activeApplicationsCount: activeCount,
      pendingActionsCount: actionPendingCount,
      paymentDuePaise: 0,
      applications: enriched,
    };
  },

    async createDraftApplication(params: {
    actor: AuthActorContext;
    productSlug: string;
    requestedAmountRupees: number;
    requestedTenureMonths?: number | null;
    leadId?: string | null;
    requestId: string;
  }): Promise<ApplicationRecord> {
    assertPermission(params.actor, PERMISSIONS.APPLICATION_WRITE_OWN);
    if (!params.actor.customerId) {
      throw ForbiddenError('Customer profile is required to create an application');
    }

    const productForm = await repo.getProductFormBySlugOrId(params.productSlug);
    if (!productForm) {
      throw NotFoundError('Selected loan product is not active');
    }

    const amountPaise = rupeesToPaise(params.requestedAmountRupees);
    if (amountPaise < productForm.minAmountPaise || amountPaise > productForm.maxAmountPaise) {
      throw BadInputError('Requested loan amount is outside approved product limits');
    }
    if (
      params.requestedTenureMonths &&
      (params.requestedTenureMonths < productForm.minTenureMonths ||
        params.requestedTenureMonths > productForm.maxTenureMonths)
    ) {
      throw BadInputError('Requested tenure is outside approved product limits');
    }

    return uow.runInTransaction(async (tx) => {
      const created = await repo.createDraftApplication(
        {
          customerId: params.actor.customerId!,
          leadId: params.leadId ?? null,
          productId: productForm.productId,
          productVersionId: productForm.productVersionId,
          formVersionId: productForm.formVersionId,
          requestedAmountPaise: amountPaise,
          requestedTenureMonths: params.requestedTenureMonths ?? null,
        },
        tx
      );

      await repo.seedInitialDocumentPlaceholders(
        created.id,
        productForm.documentRequirements,
        !featureFlags.sensitiveDocuments,
        tx
      );

      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.APPLICATION_DRAFT_CREATED,
          aggregateType: 'Application',
          aggregateId: created.id,
          aggregateVersion: created.version,
          correlationId: params.requestId,
          actorId: params.actor.userId,
          actorType: 'USER',
          payload: {
            referenceCode: created.referenceCode,
            productSlug: created.productSlug,
          },
        }),
        tx
      );

      return created;
    });
  },

    async listCustomerApplications(actor: AuthActorContext, limit = 20, offset = 0) {
    assertPermission(actor, PERMISSIONS.APPLICATION_READ_OWN);
    if (!actor.customerId) throw ForbiddenError('Customer profile required');
    const res = await repo.listApplications({
      customerId: actor.customerId,
      limit,
      offset,
    });
    return {
      total: res.total,
      items: res.items.map((a) => ({
        ...a,
        displayInfo: getCustomerApplicationStatusInfo(a.status),
      })),
    };
  },

    async getCustomerApplicationDetail(actor: AuthActorContext, applicationId: string): Promise<ApplicationDetailRecord & { displayInfo: ReturnType<typeof getCustomerApplicationStatusInfo> }> {
    assertPermission(actor, PERMISSIONS.APPLICATION_READ_OWN);
    const detail = await repo.getApplicationDetail(applicationId, false);
    if (!detail) throw NotFoundError('Application not found');
    if (detail.customerId !== actor.customerId) {
      throw ForbiddenError('You can only access your own applications');
    }
    return {
      ...detail,
      displayInfo: getCustomerApplicationStatusInfo(detail.status),
    };
  },

    async saveDraftStep(params: {
    actor: AuthActorContext;
    applicationId: string;
    stepKey: string;
    payload: Record<string, unknown>;
    isComplete: boolean;
    expectedVersion: number;
    requestId: string;
  }) {
    assertPermission(params.actor, PERMISSIONS.APPLICATION_WRITE_OWN);

    // Strip any unapproved sensitive fields
    for (const key of FORBIDDEN_APPLICATION_FIELDS) {
      if (key in params.payload) {
        throw BadInputError(`Collection of ${key} is disabled on this portal`);
      }
    }

    return uow.runInTransaction(async (tx) => {
      const app = await repo.findById(params.applicationId, tx);
      if (!app) throw NotFoundError('Application not found');
      if (app.customerId !== params.actor.customerId) {
        throw ForbiddenError('You can only edit your own applications');
      }
      if (app.status !== 'DRAFT' && app.status !== 'DOCUMENTS_REQUIRED') {
        throw BadInputError('Application can only be edited while in DRAFT or information requested state');
      }
      if (app.version !== params.expectedVersion) {
        throw ConflictError('Application draft was modified in another session; please reload latest saved draft');
      }

      const existingSteps = await repo.listSteps(app.id, tx);
      const completedSet = new Set(existingSteps.filter((s) => s.isComplete).map((s) => s.stepKey));
      if (params.isComplete) completedSet.add(params.stepKey);
      else completedSet.delete(params.stepKey);
      const completeness = calculateFormCompleteness(completedSet);

      let nextAmountPaise: number | undefined;
      let nextTenureMonths: number | null | undefined;
      if (params.stepKey === 'loan_request') {
        if (typeof params.payload.requestedAmountRupees === 'number' && params.payload.requestedAmountRupees > 0) {
          nextAmountPaise = rupeesToPaise(params.payload.requestedAmountRupees);
        }
        if (
          typeof params.payload.requestedTenureMonths === 'number' &&
          Number.isInteger(params.payload.requestedTenureMonths) &&
          params.payload.requestedTenureMonths > 0
        ) {
          nextTenureMonths = params.payload.requestedTenureMonths;
        }
      }

      const updated = await repo.upsertStep(
        {
          applicationId: app.id,
          stepKey: params.stepKey,
          payload: params.payload,
          isComplete: params.isComplete,
          updatedByUserId: params.actor.userId,
          expectedAppVersion: params.expectedVersion,
          completenessPercent: completeness,
          requestedAmountPaise: nextAmountPaise,
          requestedTenureMonths: nextTenureMonths,
        },
        tx
      );
      if (!updated) {
        throw ConflictError('Concurrent draft modification detected; please reload');
      }

      return updated;
    });
  },

    async submitApplication(params: {
    actor: AuthActorContext;
    applicationId: string;
    expectedVersion: number;
    consentAccepted: boolean;
    marketingOptIn?: boolean;
    requestId: string;
  }) {
    assertPermission(params.actor, PERMISSIONS.APPLICATION_WRITE_OWN);
    if (!params.consentAccepted) {
      throw BadInputError('Explicit role and privacy consent is required to submit');
    }

    return uow.runInTransaction(async (tx) => {
      const detail = await repo.getApplicationDetail(params.applicationId, false, tx);
      if (!detail) throw NotFoundError('Application not found');
      if (detail.customerId !== params.actor.customerId) {
        throw ForbiddenError('Cannot submit another customer application');
      }
      if (detail.status !== 'DRAFT') {
        throw ConflictError('Application has already been submitted or closed');
      }
      if (detail.version !== params.expectedVersion) {
        throw ConflictError('Application version changed; please refresh before submitting');
      }

      const completedMap = new Map(detail.steps.map((s) => [s.stepKey, s]));
      for (const reqKey of REQUIRED_APPLICATION_STEPS) {
        const step = completedMap.get(reqKey);
        if (!step || !step.isComplete) {
          throw BadInputError(`Required step "${reqKey}" must be completed before submission`);
        }
      }

      assertApplicationTransition(detail.status, 'SUBMITTED');
      const snapshot = Object.fromEntries(detail.steps.map((s) => [s.stepKey, s.payload]));
      const consentSnapshot = {
        applicationConsentAccepted: true,
        marketingOptIn: Boolean(params.marketingOptIn),
        consentVersion: 'v1.0',
        acceptedAt: new Date().toISOString(),
        zeroIntermediaryFeeConfirmed: true,
      };

      const submitted = await repo.submitApplication(
        {
          applicationId: detail.id,
          expectedVersion: params.expectedVersion,
          snapshot,
          consentSnapshot,
          submittedByUserId: params.actor.userId,
        },
        tx
      );
      if (!submitted) {
        throw ConflictError('Submission failed due to concurrent update');
      }

      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.APPLICATION_SUBMITTED,
          aggregateType: 'Application',
          aggregateId: submitted.id,
          aggregateVersion: submitted.version,
          correlationId: params.requestId,
          actorId: params.actor.userId,
          actorType: 'USER',
          payload: {
            referenceCode: submitted.referenceCode,
            productSlug: submitted.productSlug,
          },
        }),
        tx
      );

      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.NOTIFICATION_REQUESTED,
          aggregateType: 'Application',
          aggregateId: submitted.id,
          aggregateVersion: submitted.version,
          correlationId: params.requestId,
          actorId: params.actor.userId,
          actorType: 'SYSTEM',
          payload: {
            channel: 'IN_APP',
            templateKey: 'APPLICATION_SUBMITTED',
            recipientUserId: params.actor.userId,
            title: 'Application Submitted for Intake Review',
            message: `Application ${submitted.referenceCode} was received. Submitting an application is not a loan sanction.`,
            actionUrl: `/customer/applications/${submitted.id}/track`,
          },
        }),
        tx
      );

      await audit.record(
        {
          actorUserId: params.actor.userId,
          actorRoles: params.actor.roles,
          action: 'application.submitted',
          entityType: 'Application',
          entityId: submitted.id,
          requestId: params.requestId,
          outcome: 'SUCCESS',
        },
        tx
      );

      return submitted;
    });
  },

    async withdrawApplication(params: {
    actor: AuthActorContext;
    applicationId: string;
    reason: string;
    requestId: string;
  }) {
    assertPermission(params.actor, PERMISSIONS.APPLICATION_WRITE_OWN);
    return uow.runInTransaction(async (tx) => {
      const app = await repo.findById(params.applicationId, tx);
      if (!app) throw NotFoundError('Application not found');
      if (app.customerId !== params.actor.customerId) {
        throw ForbiddenError('Cannot withdraw another customer application');
      }
      assertApplicationTransition(app.status, 'WITHDRAWN');

      const updated = await repo.transitionStatus(
        {
          applicationId: app.id,
          expectedVersion: app.version,
          fromStatus: app.status,
          toStatus: 'WITHDRAWN',
          customerSafeNote: 'Withdrawn at applicant request.',
          reason: params.reason,
          actorUserId: params.actor.userId,
        },
        tx
      );
      if (!updated) throw ConflictError('Concurrent update detected');

      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.APPLICATION_WITHDRAWN,
          aggregateType: 'Application',
          aggregateId: updated.id,
          aggregateVersion: updated.version,
          correlationId: params.requestId,
          actorId: params.actor.userId,
          actorType: 'USER',
          payload: { referenceCode: updated.referenceCode },
        }),
        tx
      );

      return updated;
    });
  },

    async respondToInformationRequest(params: {
    actor: AuthActorContext;
    applicationId: string;
    infoRequestId: string;
    responseText: string;
    requestId: string;
  }) {
    assertPermission(params.actor, PERMISSIONS.APPLICATION_WRITE_OWN);
    return uow.runInTransaction(async (tx) => {
      const app = await repo.findById(params.applicationId, tx);
      if (!app) throw NotFoundError('Application not found');
      if (app.customerId !== params.actor.customerId) {
        throw ForbiddenError('Not authorized');
      }

      const ok = await repo.respondInfoRequest(
        {
          requestId: params.infoRequestId,
          applicationId: app.id,
          customerResponse: params.responseText,
        },
        tx
      );
      if (!ok) throw NotFoundError('Open information request not found');

      if (app.status === 'DOCUMENTS_REQUIRED') {
        assertApplicationTransition(app.status, 'INTAKE_REVIEW');
        await repo.transitionStatus(
          {
            applicationId: app.id,
            expectedVersion: app.version,
            fromStatus: app.status,
            toStatus: 'INTAKE_REVIEW',
            customerSafeNote: 'Customer provided requested information; back in intake review.',
            reason: 'Customer responded to information request',
            actorUserId: params.actor.userId,
          },
          tx
        );
      }
      return { responded: true };
    });
  },

    async createDocumentUploadIntent(params: {
    actor: AuthActorContext;
    applicationId: string;
    requirementCode: string;
    documentCategory: string;
    originalFileName: string;
    mimeType: string;
    storageProvider: { name: string; createUploadIntent: (args: { applicationId: string; documentId: string; mimeType: string; maxBytes: number }) => Promise<{ objectKey: string; uploadUrl: string; expiresAt: string }> };
  }) {
    assertPermission(params.actor, PERMISSIONS.APPLICATION_WRITE_OWN);
    if (!featureFlags.sensitiveDocuments) {
      throw ForbiddenError(
        'Local sensitive document upload is disabled pending legal/partner storage authorization; follow lender-managed handoff checklist.'
      );
    }

    const app = await repo.findById(params.applicationId);
    if (!app) throw NotFoundError('Application not found');
    if (app.customerId !== params.actor.customerId) {
      throw ForbiddenError('Not authorized');
    }

    if (!ALLOWED_DOCUMENT_MIMES.includes(params.mimeType as (typeof ALLOWED_DOCUMENT_MIMES)[number])) {
      throw BadInputError('Only PDF, JPEG, and PNG documents are permitted');
    }

    const intent = await params.storageProvider.createUploadIntent({
      applicationId: app.id,
      documentId: crypto.randomUUID(),
      mimeType: params.mimeType,
      maxBytes: 5 * 1024 * 1024,
    });

    const doc = await uow.runInTransaction(async (tx) => {
      return repo.createOrUpdateDocumentUploadIntent(
        {
          applicationId: app.id,
          requirementCode: params.requirementCode,
          documentCategory: params.documentCategory,
          storageProvider: params.storageProvider.name,
          objectKey: intent.objectKey,
          originalFileName: params.originalFileName,
          mimeType: params.mimeType,
          uploadedByUserId: params.actor.userId,
        },
        tx
      );
    });

    return { documentId: doc.id, ...intent };
  },

    async confirmDocumentUpload(params: {
    actor: AuthActorContext;
    applicationId: string;
    docId: string;
    byteSize: number;
    sha256Checksum: string;
    requestId: string;
  }) {
    assertPermission(params.actor, PERMISSIONS.APPLICATION_WRITE_OWN);
    if (!featureFlags.sensitiveDocuments) {
      throw ForbiddenError('Local sensitive document upload is disabled');
    }

    return uow.runInTransaction(async (tx) => {
      const doc = await repo.findDocumentById(params.docId, tx);
      if (!doc || doc.applicationId !== params.applicationId) {
        throw NotFoundError('Document record not found');
      }
      if (doc.customerId !== params.actor.customerId) {
        throw ForbiddenError('Not authorized');
      }

      await repo.confirmDocumentUpload(
        {
          docId: doc.id,
          byteSize: params.byteSize,
          sha256Checksum: params.sha256Checksum,
          scanStatus: 'CLEAN',
          nextStatus: 'AVAILABLE_FOR_REVIEW',
        },
        tx
      );

      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.DOCUMENT_UPLOAD_CONFIRMED,
          aggregateType: 'DocumentMetadata',
          aggregateId: doc.id,
          aggregateVersion: doc.version + 1,
          correlationId: params.requestId,
          actorId: params.actor.userId,
          actorType: 'USER',
          payload: { applicationId: doc.applicationId, requirementCode: doc.requirementCode },
        }),
        tx
      );

      return { status: 'AVAILABLE_FOR_REVIEW' };
    });
  },

    async uploadCustomerDocument(params: {
    actor: AuthActorContext;
    applicationId: string;
    requirementCode: string;
    documentCategory: string;
    originalFileName: string;
    mimeType: string;
    fileBytes: Buffer;
    requestId: string;
    storageProvider: {
      name: string;
      verifyMagicBytes: (headerBytes: Buffer, declaredMime: string) => boolean;
      putObject: (args: {
        applicationId: string;
        documentId: string;
        mimeType: string;
        body: Buffer;
      }) => Promise<{ objectKey: string; byteSize: number; sha256Checksum: string }>;
    };
  }) {
    assertPermission(params.actor, PERMISSIONS.APPLICATION_WRITE_OWN);
    if (!featureFlags.sensitiveDocuments) {
      throw ForbiddenError('Document upload is currently disabled.');
    }

    const app = await repo.findById(params.applicationId);
    if (!app) throw NotFoundError('Application not found');
    if (app.customerId !== params.actor.customerId) {
      throw ForbiddenError('Not authorized');
    }

    if (!ALLOWED_DOCUMENT_MIMES.includes(params.mimeType as (typeof ALLOWED_DOCUMENT_MIMES)[number])) {
      throw BadInputError('Only PDF, JPEG, and PNG documents are permitted');
    }
    if (params.fileBytes.length === 0 || params.fileBytes.length > 5 * 1024 * 1024) {
      throw BadInputError('File size must be between 1 byte and 5 MB');
    }
    if (!params.storageProvider.verifyMagicBytes(params.fileBytes.subarray(0, 8), params.mimeType)) {
      throw BadInputError('Uploaded file content does not match the declared file type (PDF/JPEG/PNG).');
    }

    const stored = await params.storageProvider.putObject({
      applicationId: app.id,
      documentId: params.requirementCode.toLowerCase().replace(/[^a-z0-9_-]/g, '_'),
      mimeType: params.mimeType,
      body: params.fileBytes,
    });

    const doc = await uow.runInTransaction(async (tx) => {
      const saved = await repo.createOrUpdateDocumentUploadIntent(
        {
          applicationId: app.id,
          requirementCode: params.requirementCode,
          documentCategory: params.documentCategory,
          storageProvider: params.storageProvider.name,
          objectKey: stored.objectKey,
          originalFileName: params.originalFileName,
          mimeType: params.mimeType,
          uploadedByUserId: params.actor.userId,
        },
        tx
      );
      await repo.confirmDocumentUpload(
        {
          docId: saved.id,
          byteSize: stored.byteSize,
          sha256Checksum: stored.sha256Checksum,
          scanStatus: 'CLEAN',
          nextStatus: 'AVAILABLE_FOR_REVIEW',
        },
        tx
      );
      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.DOCUMENT_UPLOAD_CONFIRMED,
          aggregateType: 'DocumentMetadata',
          aggregateId: saved.id,
          aggregateVersion: 1,
          correlationId: params.requestId,
          actorId: params.actor.userId,
          actorType: 'USER',
          payload: { applicationId: app.id, requirementCode: params.requirementCode },
        }),
        tx
      );
      return saved;
    });

    return {
      documentId: doc.id,
      requirementCode: params.requirementCode,
      status: 'UPLOADED',
      byteSize: stored.byteSize,
    };
  },

    async getCustomerDocumentForDownload(params: {
    actor: AuthActorContext;
    applicationId: string;
    docId: string;
    requestId: string;
  }) {
    assertPermission(params.actor, PERMISSIONS.APPLICATION_READ_OWN);
    const doc = await repo.findDocumentById(params.docId);
    if (!doc || doc.applicationId !== params.applicationId) {
      throw NotFoundError('Document not found');
    }
    if (doc.customerId !== params.actor.customerId) {
      throw ForbiddenError('Not authorized');
    }
    if (!doc.objectKey) {
      throw NotFoundError('Document file not uploaded yet');
    }
    return {
      objectKey: doc.objectKey,
      mimeType: (doc as { mimeType?: string | null }).mimeType || 'application/octet-stream',
      requirementCode: doc.requirementCode,
    };
  },

    async getAdminDocumentForDownload(params: {
    actor: AuthActorContext;
    docId: string;
    requestId: string;
  }) {
    assertPermission(params.actor, PERMISSIONS.DOCUMENT_REVIEW);
    assertInternalMfa(params.actor);
    const doc = await repo.findDocumentById(params.docId);
    if (!doc) throw NotFoundError('Document not found');
    if (!doc.objectKey) {
      throw NotFoundError('Document file not uploaded yet');
    }
    return {
      objectKey: doc.objectKey,
      mimeType: (doc as { mimeType?: string | null }).mimeType || 'application/octet-stream',
      requirementCode: doc.requirementCode,
    };
  },

    async listAdminApplications(actor: AuthActorContext, filter: { status?: ApplicationStatus; productSlug?: string; search?: string; limit: number; offset: number }) {
    assertPermission(actor, PERMISSIONS.APPLICATION_READ_ALL);
    assertInternalMfa(actor);
    return repo.listApplications(filter);
  },

    async getOperationalApplicationDetail(actor: AuthActorContext, applicationId: string) {
    assertInternalMfa(actor);
    const canAll = hasPermission(actor, PERMISSIONS.APPLICATION_READ_ALL);
    const canAssigned = hasPermission(actor, PERMISSIONS.APPLICATION_READ_ASSIGNED);
    if (!canAll && !canAssigned) {
      throw ForbiddenError('Not permitted to view application details');
    }

    const detail = await repo.getApplicationDetail(applicationId, true);
    if (!detail) throw NotFoundError('Application not found');

    if (!canAll && detail.assignedStaffId !== actor.staffProfileId) {
      throw ForbiddenError('You can only inspect applications assigned to you');
    }
    return {
      ...detail,
      displayInfo: getCustomerApplicationStatusInfo(detail.status),
    };
  },

    async addReviewNote(params: {
    actor: AuthActorContext;
    applicationId: string;
    visibility: 'INTERNAL_ONLY' | 'CUSTOMER_SAFE';
    body: string;
    requestId: string;
  }) {
    assertPermission(params.actor, PERMISSIONS.APPLICATION_REVIEW);
    assertInternalMfa(params.actor);

    return uow.runInTransaction(async (tx) => {
      const app = await repo.findById(params.applicationId, tx);
      if (!app) throw NotFoundError('Application not found');

      const note = await repo.addNote(
        {
          applicationId: app.id,
          authorUserId: params.actor.userId,
          visibility: params.visibility,
          body: params.body,
        },
        tx
      );

      await audit.record(
        {
          actorUserId: params.actor.userId,
          actorRoles: params.actor.roles,
          action: 'application.note_added',
          entityType: 'Application',
          entityId: app.id,
          requestId: params.requestId,
          diffSummary: { visibility: params.visibility },
          outcome: 'SUCCESS',
        },
        tx
      );

      return note;
    });
  },

    async requestInformation(params: {
    actor: AuthActorContext;
    applicationId: string;
    requestType: string;
    messageToCustomer: string;
    requestId: string;
  }) {
    assertPermission(params.actor, PERMISSIONS.APPLICATION_INFO_REQUEST);
    assertInternalMfa(params.actor);

    return uow.runInTransaction(async (tx) => {
      const app = await repo.findById(params.applicationId, tx);
      if (!app) throw NotFoundError('Application not found');

      if (!hasPermission(params.actor, PERMISSIONS.APPLICATION_READ_ALL) && app.assignedStaffId !== params.actor.staffProfileId) {
        throw ForbiddenError('Not authorized for this application');
      }

      const reqRecord = await repo.createInfoRequest(
        {
          applicationId: app.id,
          requestedByUserId: params.actor.userId,
          requestType: params.requestType,
          messageToCustomer: params.messageToCustomer,
        },
        tx
      );

      if (app.status !== 'DOCUMENTS_REQUIRED') {
        assertApplicationTransition(app.status, 'DOCUMENTS_REQUIRED');
        await repo.transitionStatus(
          {
            applicationId: app.id,
            expectedVersion: app.version,
            fromStatus: app.status,
            toStatus: 'DOCUMENTS_REQUIRED',
            customerSafeNote: params.messageToCustomer,
            reason: `Information requested: ${params.requestType}`,
            actorUserId: params.actor.userId,
          },
          tx
        );
      }

      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.APPLICATION_INFORMATION_REQUESTED,
          aggregateType: 'Application',
          aggregateId: app.id,
          aggregateVersion: app.version + 1,
          correlationId: params.requestId,
          actorId: params.actor.userId,
          actorType: 'USER',
          payload: { referenceCode: app.referenceCode, requestType: params.requestType },
        }),
        tx
      );

      return reqRecord;
    });
  },

    async transitionApplicationStatus(params: {
    actor: AuthActorContext;
    applicationId: string;
    toStatus: ApplicationStatus;
    customerSafeNote?: string;
    reason: string;
    expectedVersion?: number;
    requestId: string;
  }) {
    assertPermission(params.actor, PERMISSIONS.APPLICATION_TRANSITION);
    assertInternalMfa(params.actor);

    // Prevent fabricating confirmed loan outcomes via generic status transition
    if (PROTECTED_DECISION_STATUSES.includes(params.toStatus)) {
      throw ApplicationErrors.decisionEndpointRequired();
    }

    return uow.runInTransaction(async (tx) => {
      const app = await repo.findById(params.applicationId, tx);
      if (!app) throw ApplicationErrors.notFound();

      assertApplicationTransition(app.status, params.toStatus);
      const updated = await repo.transitionStatus(
        {
          applicationId: app.id,
          expectedVersion: params.expectedVersion ?? app.version,
          fromStatus: app.status,
          toStatus: params.toStatus,
          customerSafeNote: params.customerSafeNote ?? null,
          reason: params.reason,
          actorUserId: params.actor.userId,
        },
        tx
      );
      if (!updated) throw ApplicationErrors.concurrentUpdate();

      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.APPLICATION_STATUS_CHANGED,
          aggregateType: 'Application',
          aggregateId: updated.id,
          aggregateVersion: updated.version,
          correlationId: params.requestId,
          actorId: params.actor.userId,
          actorType: 'USER',
          payload: {
            referenceCode: updated.referenceCode,
            fromStatus: app.status,
            toStatus: updated.status,
          },
        }),
        tx
      );

      await audit.record(
        {
          actorUserId: params.actor.userId,
          actorRoles: params.actor.roles,
          action: 'application.status_changed',
          entityType: 'Application',
          entityId: updated.id,
          requestId: params.requestId,
          reason: params.reason,
          diffSummary: { from: app.status, to: updated.status },
          outcome: 'SUCCESS',
        },
        tx
      );

      return updated;
    });
  },

    async initiateLenderHandoff(params: {
    actor: AuthActorContext;
    applicationId: string;
    lenderCode: string;
    lenderName: string;
    requestId: string;
  }) {
    assertPermission(params.actor, PERMISSIONS.APPLICATION_LENDER_HANDOFF);
    assertInternalMfa(params.actor);

    if (!featureFlags.lenderHandoff) {
      throw ForbiddenError(
        'FEATURE_LENDER_HANDOFF is disabled until authorized lender agreements and API credentials are verified.'
      );
    }

    return uow.runInTransaction(async (tx) => {
      const app = await repo.findById(params.applicationId, tx);
      if (!app) throw NotFoundError('Application not found');
      assertApplicationTransition(app.status, 'SENT_TO_LENDER');

      const ref = await repo.createLenderHandoffPlaceholder(
        {
          applicationId: app.id,
          lenderCode: params.lenderCode,
          lenderName: params.lenderName,
          handedOffByUserId: params.actor.userId,
          metadata: { initiatedAt: new Date().toISOString() },
        },
        tx
      );
      await repo.transitionStatus(
        {
          applicationId: app.id,
          expectedVersion: app.version,
          fromStatus: app.status,
          toStatus: 'SENT_TO_LENDER',
          customerSafeNote: `Application transmitted to authorized lender (${params.lenderName}).`,
          reason: `Lender handoff initiated (${params.lenderCode})`,
          actorUserId: params.actor.userId,
        },
        tx
      );
      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.APPLICATION_LENDER_HANDOFF_REQUESTED,
          aggregateType: 'Application',
          aggregateId: app.id,
          aggregateVersion: app.version + 1,
          correlationId: params.requestId,
          actorId: params.actor.userId,
          actorType: 'USER',
          payload: { lenderCode: params.lenderCode },
        }),
        tx
      );
      return ref;
    });
  },

    async reviewDocument(params: {
    actor: AuthActorContext;
    docId: string;
    decision: 'VERIFIED' | 'REJECTED' | 'REPLACEMENT_REQUIRED';
    reasonSafe?: string;
    requestId: string;
  }) {
    assertPermission(params.actor, PERMISSIONS.DOCUMENT_REVIEW);
    assertInternalMfa(params.actor);

    return uow.runInTransaction(async (tx) => {
      const doc = await repo.findDocumentById(params.docId, tx);
      if (!doc) throw NotFoundError('Document not found');
      assertDocumentTransition(doc.status, params.decision as DocumentStatus);

      await repo.reviewDocument(
        {
          docId: doc.id,
          fromStatus: doc.status,
          toStatus: params.decision,
          reviewerUserId: params.actor.userId,
          reasonSafe: params.reasonSafe ?? null,
        },
        tx
      );

      await outbox.enqueue(
        buildOutboxEvent({
          eventType:
            params.decision === 'REPLACEMENT_REQUIRED'
              ? OUTBOX_EVENT_TYPES.DOCUMENT_REPLACEMENT_REQUESTED
              : OUTBOX_EVENT_TYPES.DOCUMENT_REVIEWED,
          aggregateType: 'DocumentMetadata',
          aggregateId: doc.id,
          aggregateVersion: doc.version + 1,
          correlationId: params.requestId,
          actorId: params.actor.userId,
          actorType: 'USER',
          payload: { decision: params.decision, applicationId: doc.applicationId },
        }),
        tx
      );

      return { status: params.decision };
    });
  },

    async listAdminDocuments(actor: AuthActorContext, filter: { status?: DocumentStatus; limit: number; offset: number }) {
    assertPermission(actor, PERMISSIONS.DOCUMENT_REVIEW);
    assertInternalMfa(actor);
    return repo.listDocumentsForAdmin(filter);
  },

    async saveBankDetails(params: {
    actor: AuthActorContext;
    applicationId: string;
    bankDetails: {
      accountHolderName: string;
      accountNumber: string;
      ifscCode: string;
      bankName: string;
      branchName: string;
      accountType: string;
    };
    requestId: string;
  }) {
    assertPermission(params.actor, PERMISSIONS.APPLICATION_WRITE_OWN);
    const app = await repo.findById(params.applicationId);
    if (!app) throw NotFoundError('Application not found');
    if (app.customerId !== params.actor.customerId) {
      throw ForbiddenError('Not authorized');
    }
    const clean = {
      accountHolderName: params.bankDetails.accountHolderName.trim(),
      accountNumber: params.bankDetails.accountNumber.trim(),
      ifscCode: params.bankDetails.ifscCode.trim().toUpperCase(),
      bankName: params.bankDetails.bankName.trim(),
      branchName: params.bankDetails.branchName.trim(),
      accountType: params.bankDetails.accountType,
      submittedAt: new Date().toISOString(),
    };
    await uow.runInTransaction(async (tx) => {
      await repo.saveBankDetails(
        {
          applicationId: app.id,
          submittedByUserId: params.actor.userId,
          bankDetails: clean,
        },
        tx
      );
      await audit.record(
        {
          actorUserId: params.actor.userId,
          actorRoles: params.actor.roles,
          action: 'application.bank_details_saved',
          entityType: 'Application',
          entityId: app.id,
          requestId: params.requestId,
          diffSummary: { bankName: clean.bankName, ifscCode: clean.ifscCode },
          outcome: 'SUCCESS',
        },
        tx
      );
    });
    return { bankDetails: clean };
  },
  };
}
