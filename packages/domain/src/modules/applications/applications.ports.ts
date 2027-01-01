import type { ApplicationStatus, DocumentStatus } from '@utkarsh/contracts';
import type { TransactionContext } from '../../shared/ports.js';

export interface ProductFormDefinition {
  productId: string;
  productSlug: string;
  productTitle: string;
  productVersionId: string;
  productVersionNumber: number;
  formVersionId: string;
  formVersionNumber: number;
  minAmountPaise: number;
  maxAmountPaise: number;
  minTenureMonths: number;
  maxTenureMonths: number;
  stepsSchema: {
    steps: Array<{ key: string; title: string; required: boolean }>;
  };
  documentRequirements: Array<{
    requirementCode: string;
    documentCategory: string;
    title: string;
    reason: string;
    acceptedMimes: string[];
    maxBytes: number;
    isMandatory: boolean;
    lenderManagedOnly: boolean;
    receivingEntity: string;
  }>;
}

export interface ApplicationRecord {
  id: string;
  referenceCode: string;
  customerId: string;
  customerName: string;
  customerMobileMasked: string;
  customerEmailMasked: string | null;
  leadId: string | null;
  productId: string;
  productSlug: string;
  productTitle: string;
  productVersionId: string;
  formVersionId: string;
  requestedAmountPaise: number;
  requestedTenureMonths: number | null;
  status: ApplicationStatus;
  completenessPercent: number;
  assignedStaffId: string | null;
  assignedStaffName: string | null;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface ApplicationStepRecord {
  id: string;
  applicationId: string;
  stepKey: string;
  payload: Record<string, unknown>;
  isComplete: boolean;
  updatedAt: string;
  version: number;
}

export interface ApplicationDetailRecord extends ApplicationRecord {
  steps: ApplicationStepRecord[];
  statusHistory: Array<{
    id: string;
    fromStatus: string | null;
    toStatus: string;
    customerSafeNote: string | null;
    reason: string | null;
    actorName: string | null;
    createdAt: string;
  }>;
  requests: Array<{
    id: string;
    requestType: string;
    messageToCustomer: string;
    status: 'OPEN' | 'CUSTOMER_RESPONDED' | 'CLOSED';
    customerResponse: string | null;
    respondedAt: string | null;
    createdAt: string;
  }>;
  notes: Array<{
    id: string;
    visibility: 'INTERNAL_ONLY' | 'CUSTOMER_SAFE';
    body: string;
    authorName: string | null;
    createdAt: string;
  }>;
  documents: Array<{
    id: string;
    requirementCode: string;
    documentCategory: string;
    status: DocumentStatus;
    originalFileName: string | null;
    mimeType: string | null;
    byteSize: number | null;
    rejectionReasonSafe: string | null;
    lenderManaged: boolean;
    objectKey: string | null;
    updatedAt: string;
  }>;
  submissionsCount: number;
  lenderOutcome: {
    outcome: string;
    evidenceReference: string;
    sanctionAmountPaise: number | null;
    remarksSafe: string | null;
    recordedAt: string;
  } | null;
}

export interface ApplicationRepositoryPort {
  getProductFormBySlugOrId(slugOrId: string, tx?: TransactionContext): Promise<ProductFormDefinition | null>;
  createDraftApplication(
    input: {
      customerId: string;
      leadId?: string | null;
      productId: string;
      productVersionId: string;
      formVersionId: string;
      requestedAmountPaise: number;
      requestedTenureMonths?: number | null;
      assignedStaffId?: string | null;
    },
    tx?: TransactionContext
  ): Promise<ApplicationRecord>;
  findById(applicationId: string, tx?: TransactionContext): Promise<ApplicationRecord | null>;
  getApplicationDetail(applicationId: string, includeInternalNotes: boolean, tx?: TransactionContext): Promise<ApplicationDetailRecord | null>;
  listApplications(filter: {
    customerId?: string;
    assignedStaffId?: string;
    status?: ApplicationStatus;
    productSlug?: string;
    search?: string;
    limit: number;
    offset: number;
  }): Promise<{ items: ApplicationRecord[]; total: number }>;
  upsertStep(
    input: {
      applicationId: string;
      stepKey: string;
      payload: Record<string, unknown>;
      isComplete: boolean;
      updatedByUserId: string;
      expectedAppVersion: number;
      completenessPercent: number;
      requestedAmountPaise?: number;
      requestedTenureMonths?: number | null;
    },
    tx?: TransactionContext
  ): Promise<{ application: ApplicationRecord; step: ApplicationStepRecord } | null>;
  listSteps(applicationId: string, tx?: TransactionContext): Promise<ApplicationStepRecord[]>;
  submitApplication(
    input: {
      applicationId: string;
      expectedVersion: number;
      snapshot: Record<string, unknown>;
      consentSnapshot: Record<string, unknown>;
      submittedByUserId: string;
    },
    tx: TransactionContext
  ): Promise<ApplicationRecord | null>;
  transitionStatus(
    input: {
      applicationId: string;
      expectedVersion: number;
      fromStatus: ApplicationStatus;
      toStatus: ApplicationStatus;
      customerSafeNote?: string | null;
      reason?: string | null;
      actorUserId?: string | null;
    },
    tx: TransactionContext
  ): Promise<ApplicationRecord | null>;
  addNote(
    input: {
      applicationId: string;
      authorUserId: string;
      visibility: 'INTERNAL_ONLY' | 'CUSTOMER_SAFE';
      body: string;
    },
    tx: TransactionContext
  ): Promise<{ id: string }>;
  createInfoRequest(
    input: {
      applicationId: string;
      requestedByUserId: string;
      requestType: string;
      messageToCustomer: string;
    },
    tx: TransactionContext
  ): Promise<{ id: string }>;
  respondInfoRequest(
    input: {
      requestId: string;
      applicationId: string;
      customerResponse: string;
    },
    tx: TransactionContext
  ): Promise<boolean>;
  seedInitialDocumentPlaceholders(
    applicationId: string,
    requirements: ProductFormDefinition['documentRequirements'],
    lenderManagedDefault: boolean,
    tx: TransactionContext
  ): Promise<void>;
  findDocumentById(docId: string, tx?: TransactionContext): Promise<{
    id: string;
    applicationId: string;
    customerId: string;
    assignedStaffId: string | null;
    requirementCode: string;
    status: DocumentStatus;
    objectKey: string | null;
    mimeType: string | null;
    lenderManaged: boolean;
    version: number;
  } | null>;
  createOrUpdateDocumentUploadIntent(
    input: {
      applicationId: string;
      requirementCode: string;
      documentCategory: string;
      storageProvider: string;
      objectKey: string;
      originalFileName: string;
      mimeType: string;
      uploadedByUserId: string;
    },
    tx: TransactionContext
  ): Promise<{ id: string }>;
  confirmDocumentUpload(
    input: {
      docId: string;
      byteSize: number;
      sha256Checksum: string;
      scanStatus: string;
      nextStatus: DocumentStatus;
    },
    tx: TransactionContext
  ): Promise<boolean>;
  reviewDocument(
    input: {
      docId: string;
      fromStatus: DocumentStatus;
      toStatus: DocumentStatus;
      reviewerUserId: string;
      reasonSafe?: string | null;
    },
    tx: TransactionContext
  ): Promise<boolean>;
  recordDocumentAccessLog(
    input: {
      documentId: string;
      actorUserId: string;
      action: string;
      ipAddress?: string | null;
    },
    tx?: TransactionContext
  ): Promise<void>;
  listDocumentsForAdmin(filter: { status?: DocumentStatus; limit: number; offset: number }): Promise<{
    items: Array<{
      id: string;
      applicationId: string;
      applicationRef: string;
      requirementCode: string;
      documentCategory: string;
      status: DocumentStatus;
      originalFileName: string | null;
      lenderManaged: boolean;
      updatedAt: string;
    }>;
    total: number;
  }>;
  createLenderHandoffPlaceholder(
    input: {
      applicationId: string;
      lenderCode: string;
      lenderName: string;
      handedOffByUserId: string;
      metadata: Record<string, unknown>;
    },
    tx: TransactionContext
  ): Promise<{ id: string }>;
  saveBankDetails(
    input: {
      applicationId: string;
      submittedByUserId: string;
      bankDetails: {
        accountHolderName: string;
        accountNumber: string;
        ifscCode: string;
        bankName: string;
        branchName: string;
        accountType: string;
        submittedAt: string;
      };
    },
    tx: TransactionContext
  ): Promise<void>;
  listLocationsStates(): Promise<Array<{ code: string; name: string }>>;
  listLocationDistricts(stateCode: string): Promise<Array<{ id: string; stateCode: string; name: string }>>;
  listLocationCities(districtId: string): Promise<Array<{ id: string; districtId: string; name: string }>>;
  searchPincodes(search: string): Promise<Array<{ pincode: string; areaName: string; cityName: string; districtName: string; stateCode: string; stateName: string }>>;
}
