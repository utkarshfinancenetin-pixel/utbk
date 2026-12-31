import type { TransactionContext } from '../../shared/ports.js';

export type PrivacyRequestType = 'ACCESS' | 'CORRECTION' | 'ERASURE' | 'CONSENT_WITHDRAWAL';
export type PrivacyRequestStatus = 'SUBMITTED' | 'IN_REVIEW' | 'COMPLETED' | 'REJECTED';

export interface ConsentVersionItem {
  purpose: string;
  versionTag: string;
  title: string;
  contentSummary: string;
  granted: boolean;
  grantedAt: string | null;
  revokedAt: string | null;
}

export interface PrivacyRequestRecord {
  id: string;
  referenceCode: string;
  customerId: string;
  customerName?: string;
  requestType: PrivacyRequestType;
  status: PrivacyRequestStatus;
  details: string;
  resolutionNote: string | null;
  resolvedByUserId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CommunicationTemplateRecord {
  id: string;
  templateKey: string;
  version: number;
  locale: string;
  channel: 'SMS' | 'EMAIL' | 'IN_APP';
  externalTemplateId: string | null;
  subject: string | null;
  bodyTemplate: string;
  placeholders: string[];
  status: 'DRAFT' | 'APPROVED' | 'ARCHIVED';
  createdAt: string;
}

export interface DeliveryAttemptRecord {
  id: string;
  templateKey: string;
  channel: string;
  provider: string;
  providerMessageId: string | null;
  status: string;
  attemptsCount: number;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PrivacyCommsRepositoryPort {
  getCustomerProfileByUserId(userId: string, tx?: TransactionContext): Promise<{
    customerId: string;
    fullName: string;
    marketingOptIn: boolean;
    preferredLanguage: string;
  } | null>;
  listCustomerConsents(customerId: string): Promise<ConsentVersionItem[]>;
  recordConsentAction(
    input: {
      customerId: string;
      purpose: string;
      granted: boolean;
      source: string;
      ipAddress?: string | null;
      reason?: string | null;
    },
    tx: TransactionContext
  ): Promise<void>;
  updateCustomerPreferences(
    customerId: string,
    patch: { preferredLanguage?: string; marketingOptIn?: boolean },
    tx: TransactionContext
  ): Promise<void>;
  suppressLinkedLeadMarketing(customerId: string, tx: TransactionContext): Promise<void>;
  createPrivacyRequest(
    input: {
      customerId: string;
      requestType: PrivacyRequestType;
      details: string;
    },
    tx: TransactionContext
  ): Promise<PrivacyRequestRecord>;
  listPrivacyRequests(filter: {
    customerId?: string;
    status?: PrivacyRequestStatus;
    limit: number;
    offset: number;
  }): Promise<{ items: PrivacyRequestRecord[]; total: number }>;
  findPrivacyRequestById(id: string, tx?: TransactionContext): Promise<PrivacyRequestRecord | null>;
  updatePrivacyRequest(
    id: string,
    patch: { status: PrivacyRequestStatus; resolutionNote: string; resolvedByUserId: string },
    tx: TransactionContext
  ): Promise<PrivacyRequestRecord | null>;
  listCommunicationTemplates(): Promise<CommunicationTemplateRecord[]>;
  updateCommunicationTemplate(
    id: string,
    patch: {
      subject?: string | null;
      bodyTemplate?: string;
      externalTemplateId?: string | null;
      status?: 'DRAFT' | 'APPROVED' | 'ARCHIVED';
    },
    tx: TransactionContext
  ): Promise<CommunicationTemplateRecord | null>;
  listDeliveryAttempts(filter: {
    channel?: string;
    status?: string;
    limit: number;
    offset: number;
  }): Promise<{ items: DeliveryAttemptRecord[]; total: number }>;
}
