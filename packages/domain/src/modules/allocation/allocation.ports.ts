import type { AllocationPolicyDto, AllocationStrategy } from '@utkarsh/contracts';
import type { TransactionContext } from '../../shared/ports.js';

export interface StaffCandidateSlot {
  staffId: string;
  userId: string;
  fullName: string;
  availability: string;
  dailyQuota: number;
  assignedTodayCount: number;
  maxActiveBacklog: number;
  activeOpenCount: number;
  regionScopes: string[];
  productScopes: string[];
  onApprovedLeave: boolean;
}

export interface AllocationRunItemResult {
  leadId: string;
  referenceCode: string;
  outcome: 'ASSIGNED' | 'QUEUED_NO_CAPACITY' | 'QUEUED_NO_ELIGIBLE' | 'SKIPPED';
  assignedStaffId: string | null;
  assignedStaffName: string | null;
  reason: string;
}

export interface AllocationRepositoryPort {
  getPolicy(tx?: TransactionContext): Promise<AllocationPolicyDto>;
  lockPolicyForUpdate(tx: TransactionContext): Promise<AllocationPolicyDto & { roundRobinCursorStaffId: string | null }>;
  updatePolicy(
    policyId: string,
    patch: {
      strategy?: AllocationStrategy;
      autoAssignEnabled?: boolean;
      skipUnavailableStaff?: boolean;
      allowManualReassign?: boolean;
      defaultDailyQuota?: number;
    },
    tx?: TransactionContext
  ): Promise<AllocationPolicyDto>;
  updateRoundRobinCursor(policyId: string, staffId: string, tx: TransactionContext): Promise<void>;
  isWorkingDay(localBusinessDate: string, tx?: TransactionContext): Promise<boolean>;
  claimNextQueuedLeadIds(limit: number, tx: TransactionContext): Promise<Array<{ id: string; referenceCode: string; productSlug: string | null; stateCode: string | null; consentOptOut: boolean; status: string; version: number }>>;
  lockLeadForAllocation(leadId: string, tx: TransactionContext): Promise<{
    id: string;
    referenceCode: string;
    productSlug: string | null;
    stateCode: string | null;
    consentOptOut: boolean;
    status: string;
    hasActiveAssignment: boolean;
    version: number;
  } | null>;
  ensureAndLockStaffCapacities(localBusinessDate: string, tx: TransactionContext): Promise<StaffCandidateSlot[]>;
  commitLeadAssignment(
    input: {
      leadId: string;
      fromStatus: string;
      staffId: string;
      assignmentType: 'AUTO_ROUND_ROBIN' | 'AUTO_LEAST_LOADED' | 'AUTO_RANDOMIZED_FAIR' | 'MANUAL' | 'REASSIGNMENT';
      assignedByUserId?: string | null;
      reason: string;
      localBusinessDate: string;
      incrementDailyQuota: boolean;
    },
    tx: TransactionContext
  ): Promise<void>;
  endActiveLeadAssignment(
    leadId: string,
    endedReason: string,
    tx: TransactionContext
  ): Promise<{ previousStaffId: string } | null>;
  recordAllocationAttempt(
    input: {
      leadId: string;
      status: 'ASSIGNED' | 'QUEUED_NO_CAPACITY' | 'QUEUED_NO_ELIGIBLE' | 'SKIPPED';
      reason: string;
      idempotencyKey: string;
      staffId?: string | null;
    },
    tx: TransactionContext
  ): Promise<void>;
  listUnassignedQueue(limit?: number): Promise<Array<{ id: string; referenceCode: string; fullName: string; productSlug: string | null; stateCode: string | null; cityName: string | null; status: string; createdAt: string; lastAttemptReason: string | null }>>;
}
