import type { Permission, UserRole } from './roles.js';
import type {
  AllocationStrategy,
  ApplicationStatus,
  DocumentStatus,
  LeadStatus,
  PaymentStatus,
  StaffAvailability,
  TaskStatus,
  TicketStatus,
} from './states.js';

export interface AuthUserDto {
  id: string;
  fullName: string;
  email: string | null;
  mobile: string | null;
  roles: UserRole[];
  permissions: Permission[];
  mfaEnabled: boolean;
  mfaVerifiedInSession: boolean;
  staffProfileId: string | null;
  customerId: string | null;
  regionScopes: string[];
}

export interface ProductCatalogDto {
  id: string;
  slug: string;
  title: string;
  categoryValue: string;
  shortTag: string;
  minAmountPaise: number;
  maxAmountPaise: number;
  minTenureMonths: number;
  maxTenureMonths: number;
  rateSummary: string;
  aprSummary: string;
  processingFeeSummary: string;
  minCibilLabel: string;
  activeFormVersionId: string | null;
  activeFormVersionNumber: number;
}

export interface LeadSummaryDto {
  id: string;
  referenceCode: string;
  fullName: string;
  phoneMasked: string;
  emailMasked: string | null;
  productSlug: string | null;
  productName: string | null;
  requestedAmountPaise: number | null;
  stateName: string | null;
  cityName: string | null;
  source: string;
  status: LeadStatus;
  consentMarketing: boolean;
  consentOptOut: boolean;
  assignedStaffId: string | null;
  assignedStaffName: string | null;
  nextFollowUpAt: string | null;
  lastContactedAt: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface ApplicationSummaryDto {
  id: string;
  referenceCode: string;
  customerId: string;
  productSlug: string;
  productTitle: string;
  requestedAmountPaise: number;
  requestedTenureMonths: number | null;
  status: ApplicationStatus;
  customerStatusLabel: string;
  completenessPercent: number;
  nextActionLabel: string;
  nextActionOwner: 'CUSTOMER' | 'STAFF' | 'ADMIN' | 'LENDER' | 'NONE';
  submittedAt: string | null;
  updatedAt: string;
  version: number;
}

export interface StaffSummaryDto {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  mobile: string | null;
  role: UserRole;
  teamName: string | null;
  availability: StaffAvailability;
  dailyQuota: number;
  assignedTodayCount: number;
  maxActiveBacklog: number;
  activeOpenCount: number;
  regionScopes: string[];
  productScopes: string[];
  isActive: boolean;
}

export interface AllocationPolicyDto {
  id: string;
  name: string;
  strategy: AllocationStrategy;
  autoAssignEnabled: boolean;
  skipUnavailableStaff: boolean;
  allowManualReassign: boolean;
  defaultDailyQuota: number;
  businessTimezone: string;
  version: number;
}

export interface TaskDto {
  id: string;
  taskType: string;
  status: TaskStatus;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  title: string;
  notes: string | null;
  dueAt: string;
  leadId: string | null;
  applicationId: string | null;
  ticketId: string | null;
  assignedStaffId: string;
  assignedStaffName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SupportTicketSummaryDto {
  id: string;
  referenceCode: string;
  category: string;
  subject: string;
  status: TicketStatus;
  priority: string;
  applicationId: string | null;
  applicationRef: string | null;
  assignedStaffId: string | null;
  slaDueAt: string | null;
  slaBreached: boolean;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface DocumentMetadataDto {
  id: string;
  applicationId: string;
  requirementCode: string;
  documentCategory: string;
  status: DocumentStatus;
  originalFileName: string | null;
  mimeType: string | null;
  byteSize: number | null;
  rejectionReasonSafe: string | null;
  lenderManaged: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecordDto {
  id: string;
  referenceCode: string;
  applicationId: string;
  category: string;
  amountPaise: number;
  currency: string;
  status: PaymentStatus;
  provider: string;
  providerTransactionRefMasked: string | null;
  verifiedAt: string | null;
  receiptId: string | null;
  createdAt: string;
}

export interface NotificationDto {
  id: string;
  channel: 'IN_APP' | 'SMS' | 'EMAIL';
  title: string;
  message: string;
  relatedEntityType: string | null;
  relatedEntityId: string | null;
  actionUrl: string | null;
  readAt: string | null;
  createdAt: string;
}
