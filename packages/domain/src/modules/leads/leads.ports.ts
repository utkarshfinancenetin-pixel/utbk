import type { LeadStatus, LeadSummaryDto } from '@utkarsh/contracts';
import type { TransactionContext } from '../../shared/ports.js';

export interface LeadRecord {
  id: string;
  referenceCode: string;
  fullName: string;
  phoneE164: string;
  email: string | null;
  productSlug: string | null;
  requestedAmountPaise: number | null;
  stateCode: string | null;
  cityName: string | null;
  languagePreference: string;
  source: 'WEBSITE' | 'META_ADS' | 'MANUAL' | 'CSV_IMPORT';
  sourceExternalId: string | null;
  campaignId: string | null;
  adsetId: string | null;
  adId: string | null;
  formId: string | null;
  utmParams: Record<string, string>;
  consentMarketing: boolean;
  consentOptOut: boolean;
  consentEvidence: Record<string, unknown>;
  status: LeadStatus;
  customerId: string | null;
  duplicateOfLeadId: string | null;
  assignedStaffId: string | null;
  assignedStaffName: string | null;
  nextFollowUpAt: string | null;
  lastContactedAt: string | null;
  closedReason: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface LeadDetailDto extends LeadSummaryDto {
  phoneFull?: string | null;
  emailFull?: string | null;
  campaignId: string | null;
  adsetId: string | null;
  adId: string | null;
  formId: string | null;
  utmParams: Record<string, string>;
  duplicateOfLeadId: string | null;
  closedReason: string | null;
  history: Array<{
    id: string;
    fromStatus: string | null;
    toStatus: string;
    reason: string | null;
    actorName: string | null;
    createdAt: string;
  }>;
  contactAttempts: Array<{
    id: string;
    staffName: string;
    disposition: string;
    notes: string | null;
    contactedAt: string;
    nextFollowUpAt: string | null;
  }>;
  assignments: Array<{
    id: string;
    staffId: string;
    staffName: string;
    assignmentType: string;
    reason: string | null;
    assignedAt: string;
    endedAt: string | null;
  }>;
}

export interface LeadListFilter {
  search?: string;
  status?: LeadStatus;
  source?: string;
  stateCode?: string;
  productSlug?: string;
  assignedStaffId?: string;
  unassignedOnly?: boolean;
  limit: number;
  offset: number;
  scopedStaffId?: string;
  scopedRegions?: string[];
}

export interface LeadRepositoryPort {
  findById(leadId: string, tx?: TransactionContext): Promise<LeadRecord | null>;
  findBySourceExternalId(source: string, externalId: string, tx?: TransactionContext): Promise<LeadRecord | null>;
  findRecentDuplicateCandidate(phoneE164: string, email: string | null, tx?: TransactionContext): Promise<LeadRecord | null>;
  insertLead(
    input: {
      fullName: string;
      phoneE164: string;
      email?: string | null;
      productSlug?: string | null;
      requestedAmountPaise?: number | null;
      stateCode?: string | null;
      cityName?: string | null;
      languagePreference?: string;
      source: 'WEBSITE' | 'META_ADS' | 'MANUAL' | 'CSV_IMPORT';
      sourceExternalId?: string | null;
      campaignId?: string | null;
      adsetId?: string | null;
      adId?: string | null;
      formId?: string | null;
      utmParams?: Record<string, string>;
      consentMarketing: boolean;
      consentEvidence: Record<string, unknown>;
      status: LeadStatus;
      duplicateOfLeadId?: string | null;
      actorUserId?: string | null;
    },
    tx?: TransactionContext
  ): Promise<LeadRecord>;
  recordSourceEvent(
    input: { leadId: string; source: string; externalEventId: string; sanitizedPayload: Record<string, unknown> },
    tx?: TransactionContext
  ): Promise<void>;
  recordConsent(
    input: {
      leadId: string;
      customerId?: string | null;
      purpose: string;
      granted: boolean;
      source: string;
      ipAddress?: string | null;
      evidenceMetadata: Record<string, unknown>;
    },
    tx?: TransactionContext
  ): Promise<void>;
  transitionStatus(
    input: {
      leadId: string;
      expectedVersion: number;
      fromStatus: LeadStatus;
      toStatus: LeadStatus;
      reason?: string | null;
      actorUserId?: string | null;
      closedReason?: string | null;
    },
    tx?: TransactionContext
  ): Promise<LeadRecord | null>;
  listLeads(filter: LeadListFilter): Promise<{ items: LeadRecord[]; total: number }>;
  getLeadDetail(leadId: string): Promise<LeadDetailDto | null>;
  createImportJob(
    input: {
      uploadedByUserId: string;
      filename: string;
      totalRows: number;
      importedCount: number;
      duplicateCount: number;
      errorCount: number;
      errorsSummary: Array<{ row: number; message: string }>;
    },
    tx?: TransactionContext
  ): Promise<{ id: string }>;
}
