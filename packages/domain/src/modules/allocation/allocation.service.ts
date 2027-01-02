import {
  OUTBOX_EVENT_TYPES,
  PERMISSIONS,
  getLocalBusinessDate,
  type AllocationPolicyDto,
  type AllocationStrategy,
} from '@utkarsh/contracts';
import { BadInputError, ConflictError, ForbiddenError, NotFoundError } from '../../shared/errors.js';
import { assertInternalMfa, assertPermission, type AuthActorContext } from '../../shared/rbac.js';
import { buildOutboxEvent } from '../../shared/state-machines.js';
import type { AuditRepositoryPort, TransactionContext, UnitOfWork } from '../../shared/ports.js';
import type { OutboxStorePort } from '../identity/identity.ports.js';
import type {
  AllocationRepositoryPort,
  AllocationRunItemResult,
  StaffCandidateSlot,
} from './allocation.ports.js';

export function isStaffEligibleForLead(
  staff: StaffCandidateSlot,
  lead: { productSlug: string | null; stateCode: string | null },
  skipUnavailable: boolean,
  ignoreDailyQuota = false
): { eligible: boolean; reason?: string } {
  if (skipUnavailable && staff.availability !== 'AVAILABLE') {
    return { eligible: false, reason: `Availability is ${staff.availability}` };
  }
  if (staff.onApprovedLeave) {
    return { eligible: false, reason: 'Staff is on approved leave' };
  }
  if (
    lead.stateCode &&
    staff.regionScopes.length > 0 &&
    !staff.regionScopes.includes('ALL') &&
    !staff.regionScopes.includes(lead.stateCode)
  ) {
    return { eligible: false, reason: `Region ${lead.stateCode} outside scope` };
  }
  if (
    lead.productSlug &&
    staff.productScopes.length > 0 &&
    !staff.productScopes.includes('ALL') &&
    !staff.productScopes.includes(lead.productSlug)
  ) {
    return { eligible: false, reason: `Product ${lead.productSlug} outside scope` };
  }
  if (!ignoreDailyQuota && staff.dailyQuota > 0 && staff.assignedTodayCount >= staff.dailyQuota) {
    return { eligible: false, reason: 'Daily quota exhausted' };
  }
  if (!ignoreDailyQuota && staff.activeOpenCount >= staff.maxActiveBacklog) {
    return { eligible: false, reason: 'Active backlog cap reached' };
  }
  return { eligible: true };
}

export function pickNextStaffByStrategy(
  eligible: StaffCandidateSlot[],
  strategy: AllocationStrategy,
  cursorStaffId: string | null,
  seedString: string
): StaffCandidateSlot | null {
  if (eligible.length === 0) return null;
  if (strategy === 'MANUAL') return null;

  if (strategy === 'LEAST_LOADED') {
    return [...eligible].sort((a, b) => {
      if (a.activeOpenCount !== b.activeOpenCount) return a.activeOpenCount - b.activeOpenCount;
      if (a.assignedTodayCount !== b.assignedTodayCount) return a.assignedTodayCount - b.assignedTodayCount;
      return a.staffId.localeCompare(b.staffId);
    })[0]!;
  }

  if (strategy === 'RANDOMIZED_FAIR') {
    let hash = 0;
    for (let i = 0; i < seedString.length; i += 1) {
      hash = (hash * 31 + seedString.charCodeAt(i)) >>> 0;
    }
    const weighted = [...eligible].sort((a, b) => {
      const remA = a.dailyQuota - a.assignedTodayCount;
      const remB = b.dailyQuota - b.assignedTodayCount;
      if (remA !== remB) return remB - remA;
      return a.staffId.localeCompare(b.staffId);
    });
    return weighted[hash % weighted.length]!;
  }

  // ROUND_ROBIN: deterministic order by staffId with persisted cursor wrap-around
  const sorted = [...eligible].sort((a, b) => a.staffId.localeCompare(b.staffId));
  if (!cursorStaffId) return sorted[0]!;
  const afterCursor = sorted.find((s) => s.staffId > cursorStaffId);
  return afterCursor ?? sorted[0]!;
}

export type AllocationService = ReturnType<typeof AllocationService>;

export function AllocationService(
  uow: UnitOfWork,
  repo: AllocationRepositoryPort,
  outbox: OutboxStorePort,
  audit: AuditRepositoryPort
) {
  async function allocateLockedLeadInsideTx(policy: AllocationPolicyDto & { roundRobinCursorStaffId: string | null }, lead: {
      id: string;
      referenceCode: string;
      productSlug: string | null;
      stateCode: string | null;
      consentOptOut: boolean;
      status: string;
      hasActiveAssignment: boolean;
      version: number;
    }, correlationId: string, now: Date, tx: TransactionContext): Promise<AllocationRunItemResult> {
    if (!policy.autoAssignEnabled || policy.strategy === 'MANUAL' || lead.hasActiveAssignment || lead.consentOptOut) {
      return {
        leadId: lead.id,
        referenceCode: lead.referenceCode,
        outcome: 'SKIPPED',
        assignedStaffId: null,
        assignedStaffName: null,
        reason: 'Auto allocation skipped by policy or lead state',
      };
    }

    const localDate = getLocalBusinessDate(now, policy.businessTimezone);
    const workingDay = await repo.isWorkingDay(localDate, tx);
    if (!workingDay) {
      return {
        leadId: lead.id,
        referenceCode: lead.referenceCode,
        outcome: 'QUEUED_NO_CAPACITY',
        assignedStaffId: null,
        assignedStaffName: null,
        reason: 'Outside working calendar day',
      };
    }

    const slots = await repo.ensureAndLockStaffCapacities(localDate, tx);
    let eligible = slots.filter((s) => isStaffEligibleForLead(s, lead, policy.skipUnavailableStaff).eligible);
    // Soft quota fallback: if 500+ leads arrive and everyone hits daily quota, keep distributing 1-by-1 evenly
    if (eligible.length === 0) {
      eligible = slots.filter((s) => isStaffEligibleForLead(s, lead, policy.skipUnavailableStaff, true).eligible);
    }
    const chosen = pickNextStaffByStrategy(eligible, policy.strategy, policy.roundRobinCursorStaffId, lead.id);

    if (!chosen) {
      await repo.recordAllocationAttempt(
        {
          leadId: lead.id,
          status: 'QUEUED_NO_CAPACITY',
          reason: 'No available capacity on arrival',
          idempotencyKey: `${correlationId}:${lead.id}`,
        },
        tx
      );
      return {
        leadId: lead.id,
        referenceCode: lead.referenceCode,
        outcome: 'QUEUED_NO_CAPACITY',
        assignedStaffId: null,
        assignedStaffName: null,
        reason: 'No available capacity on arrival',
      };
    }

    const assignmentType =
      policy.strategy === 'LEAST_LOADED'
        ? 'AUTO_LEAST_LOADED'
        : policy.strategy === 'RANDOMIZED_FAIR'
          ? 'AUTO_RANDOMIZED_FAIR'
          : 'AUTO_ROUND_ROBIN';

    await repo.commitLeadAssignment(
      {
        leadId: lead.id,
        fromStatus: lead.status,
        staffId: chosen.staffId,
        assignmentType,
        reason: `Auto-allocated via ${policy.strategy}`,
        localBusinessDate: localDate,
        incrementDailyQuota: true,
      },
      tx
    );
    await repo.updateRoundRobinCursor(policy.id, chosen.staffId, tx);
    await emitAssignmentOutboxEvents(lead.id, lead.referenceCode, chosen, correlationId, null, tx);

    return {
      leadId: lead.id,
      referenceCode: lead.referenceCode,
      outcome: 'ASSIGNED',
      assignedStaffId: chosen.staffId,
      assignedStaffName: chosen.fullName,
      reason: `Assigned via ${policy.strategy}`,
    };
  }

  async function emitAssignmentOutboxEvents(leadId: string, referenceCode: string, chosen: StaffCandidateSlot, correlationId: string, actorId: string | null, tx: TransactionContext) {
    await outbox.enqueue(
      buildOutboxEvent({
        eventType: OUTBOX_EVENT_TYPES.LEAD_ASSIGNED,
        aggregateType: 'Lead',
        aggregateId: leadId,
        aggregateVersion: 1,
        correlationId,
        actorId,
        actorType: actorId ? 'USER' : 'SYSTEM',
        payload: {
          referenceCode,
          staffId: chosen.staffId,
        },
      }),
      tx
    );

    await outbox.enqueue(
      buildOutboxEvent({
        eventType: OUTBOX_EVENT_TYPES.NOTIFICATION_REQUESTED,
        aggregateType: 'Lead',
        aggregateId: leadId,
        aggregateVersion: 1,
        correlationId,
        actorId,
        actorType: actorId ? 'USER' : 'SYSTEM',
        payload: {
          channel: 'IN_APP',
          templateKey: 'LEAD_ASSIGNED',
          recipientUserId: chosen.userId,
          title: 'New Lead Assigned',
          message: `Lead ${referenceCode} has been assigned to you.`,
          actionUrl: `/staff/leads/${leadId}`,
        },
      }),
      tx
    );
  }

  return {
    async getPolicy(actor: AuthActorContext): Promise<AllocationPolicyDto> {
    assertPermission(actor, PERMISSIONS.ALLOCATION_MANAGE);
    assertInternalMfa(actor);
    return repo.getPolicy();
  },

    async updatePolicy(params: {
    actor: AuthActorContext;
    patch: {
      strategy?: AllocationStrategy;
      autoAssignEnabled?: boolean;
      skipUnavailableStaff?: boolean;
      allowManualReassign?: boolean;
      defaultDailyQuota?: number;
    };
    requestId: string;
  }): Promise<AllocationPolicyDto> {
    assertPermission(params.actor, PERMISSIONS.ALLOCATION_MANAGE);
    assertInternalMfa(params.actor);

    return uow.runInTransaction(async (tx) => {
      const current = await repo.lockPolicyForUpdate(tx);
      const updated = await repo.updatePolicy(current.id, params.patch, tx);
      await audit.record(
        {
          actorUserId: params.actor.userId,
          actorRoles: params.actor.roles,
          action: 'allocation.policy_updated',
          entityType: 'AllocationPolicy',
          entityId: current.id,
          requestId: params.requestId,
          diffSummary: params.patch,
          outcome: 'SUCCESS',
        },
        tx
      );
      return updated;
    });
  },

    async getQueue(actor: AuthActorContext, limit = 50) {
    assertPermission(actor, PERMISSIONS.ALLOCATION_MANAGE);
    assertInternalMfa(actor);
    const policy = await repo.getPolicy();
    const queue = await repo.listUnassignedQueue(limit);
    return { policy, queue };
  },

    async previewAssignment(params: {
    actor: AuthActorContext;
    leadId: string;
    dateOverride?: Date;
  }) {
    assertPermission(params.actor, PERMISSIONS.LEAD_ASSIGN);
    assertInternalMfa(params.actor);

    return uow.runInTransaction(async (tx) => {
      const policy = await repo.getPolicy(tx);
      const lead = await repo.lockLeadForAllocation(params.leadId, tx);
      if (!lead) throw NotFoundError('Lead not found');
      const localDate = getLocalBusinessDate(params.dateOverride ?? new Date(), policy.businessTimezone);
      const slots = await repo.ensureAndLockStaffCapacities(localDate, tx);

      return {
        lead,
        localBusinessDate: localDate,
        candidates: slots.map((s) => {
          const check = isStaffEligibleForLead(s, lead, policy.skipUnavailableStaff);
          return {
            ...s,
            eligible: check.eligible,
            ineligibleReason: check.reason ?? null,
          };
        }),
      };
    });
  },

    async allocateSingleLeadSystem(params: {
    leadId: string;
    correlationId: string;
    dateOverride?: Date;
  }): Promise<AllocationRunItemResult> {
    return uow.runInTransaction(async (tx) => {
      const policy = await repo.lockPolicyForUpdate(tx);
      const lead = await repo.lockLeadForAllocation(params.leadId, tx);
      if (!lead) {
        throw NotFoundError('Lead not found');
      }
      return allocateLockedLeadInsideTx(policy, lead, params.correlationId, params.dateOverride ?? new Date(), tx);
    });
  },

    async runAutoAllocationBatch(params: {
    actor?: AuthActorContext;
    limit?: number;
    correlationId: string;
    dateOverride?: Date;
  }): Promise<{
    localBusinessDate: string;
    processed: number;
    assignedCount: number;
    queuedCount: number;
    results: AllocationRunItemResult[];
  }> {
    if (params.actor) {
      assertPermission(params.actor, PERMISSIONS.ALLOCATION_MANAGE);
      assertInternalMfa(params.actor);
    }

    const batchLimit = Math.min(200, Math.max(1, params.limit ?? 50));
    const now = params.dateOverride ?? new Date();

    return uow.runInTransaction(async (tx) => {
      const policy = await repo.lockPolicyForUpdate(tx);
      const localDate = getLocalBusinessDate(now, policy.businessTimezone);

      if (!policy.autoAssignEnabled || policy.strategy === 'MANUAL') {
        return {
          localBusinessDate: localDate,
          processed: 0,
          assignedCount: 0,
          queuedCount: 0,
          results: [],
        };
      }

      const workingDay = await repo.isWorkingDay(localDate, tx);
      if (!workingDay) {
        return {
          localBusinessDate: localDate,
          processed: 0,
          assignedCount: 0,
          queuedCount: 0,
          results: [],
        };
      }

      const queuedLeads = await repo.claimNextQueuedLeadIds(batchLimit, tx);
      const slots = await repo.ensureAndLockStaffCapacities(localDate, tx);
      let cursor = policy.roundRobinCursorStaffId;
      const results: AllocationRunItemResult[] = [];
      let assignedCount = 0;
      let queuedCount = 0;

      for (const lead of queuedLeads) {
        const lockedLead = await repo.lockLeadForAllocation(lead.id, tx);
        if (!lockedLead || lockedLead.hasActiveAssignment || (lockedLead.status !== 'NEW' && lockedLead.status !== 'QUEUED')) {
          results.push({
            leadId: lead.id,
            referenceCode: lead.referenceCode,
            outcome: 'SKIPPED',
            assignedStaffId: null,
            assignedStaffName: null,
            reason: 'Already assigned or not in allocatable state',
          });
          continue;
        }

        if (lockedLead.consentOptOut) {
          await repo.recordAllocationAttempt(
            {
              leadId: lockedLead.id,
              status: 'SKIPPED',
              reason: 'Lead opted out of contact',
              idempotencyKey: `${params.correlationId}:${lockedLead.id}`,
            },
            tx
          );
          results.push({
            leadId: lockedLead.id,
            referenceCode: lockedLead.referenceCode,
            outcome: 'SKIPPED',
            assignedStaffId: null,
            assignedStaffName: null,
            reason: 'Lead opted out of contact',
          });
          continue;
        }

        let eligible = slots.filter((s) => isStaffEligibleForLead(s, lockedLead, policy.skipUnavailableStaff).eligible);
        // Soft quota fallback so bulk 500+ lead bursts keep assigning 1-by-1 to all active staff
        if (eligible.length === 0) {
          eligible = slots.filter((s) => isStaffEligibleForLead(s, lockedLead, policy.skipUnavailableStaff, true).eligible);
        }
        const chosen = pickNextStaffByStrategy(eligible, policy.strategy, cursor, lockedLead.id);

        if (!chosen) {
          const hasAnyEligibleScope = slots.some(
            (s) =>
              (!policy.skipUnavailableStaff || s.availability === 'AVAILABLE') &&
              !s.onApprovedLeave &&
              (!lockedLead.stateCode ||
                s.regionScopes.length === 0 ||
                s.regionScopes.includes('ALL') ||
                s.regionScopes.includes(lockedLead.stateCode))
          );
          const outcome = hasAnyEligibleScope ? 'QUEUED_NO_CAPACITY' : 'QUEUED_NO_ELIGIBLE';
          const reason = hasAnyEligibleScope
            ? 'All eligible staff daily quotas or backlogs are full'
            : 'No available active staff match lead region/product scope';
          await repo.recordAllocationAttempt(
            {
              leadId: lockedLead.id,
              status: outcome,
              reason,
              idempotencyKey: `${params.correlationId}:${lockedLead.id}`,
            },
            tx
          );
          queuedCount += 1;
          results.push({
            leadId: lockedLead.id,
            referenceCode: lockedLead.referenceCode,
            outcome,
            assignedStaffId: null,
            assignedStaffName: null,
            reason,
          });
          continue;
        }

        const assignmentType =
          policy.strategy === 'LEAST_LOADED'
            ? 'AUTO_LEAST_LOADED'
            : policy.strategy === 'RANDOMIZED_FAIR'
              ? 'AUTO_RANDOMIZED_FAIR'
              : 'AUTO_ROUND_ROBIN';

        await repo.commitLeadAssignment(
          {
            leadId: lockedLead.id,
            fromStatus: lockedLead.status,
            staffId: chosen.staffId,
            assignmentType,
            reason: `Auto-allocated via ${policy.strategy}`,
            localBusinessDate: localDate,
            incrementDailyQuota: true,
          },
          tx
        );

        chosen.assignedTodayCount += 1;
        chosen.activeOpenCount += 1;
        cursor = chosen.staffId;
        await repo.updateRoundRobinCursor(policy.id, cursor, tx);

        await repo.recordAllocationAttempt(
          {
            leadId: lockedLead.id,
            status: 'ASSIGNED',
            reason: `Assigned to ${chosen.fullName}`,
            idempotencyKey: `${params.correlationId}:${lockedLead.id}`,
            staffId: chosen.staffId,
          },
          tx
        );

        await emitAssignmentOutboxEvents(lockedLead.id, lockedLead.referenceCode, chosen, params.correlationId, null, tx);

        assignedCount += 1;
        results.push({
          leadId: lockedLead.id,
          referenceCode: lockedLead.referenceCode,
          outcome: 'ASSIGNED',
          assignedStaffId: chosen.staffId,
          assignedStaffName: chosen.fullName,
          reason: `Assigned via ${policy.strategy}`,
        });
      }

      if (params.actor) {
        await audit.record(
          {
            actorUserId: params.actor.userId,
            actorRoles: params.actor.roles,
            action: 'allocation.batch_run',
            entityType: 'AllocationPolicy',
            entityId: policy.id,
            requestId: params.correlationId,
            diffSummary: { localDate, processed: results.length, assignedCount, queuedCount },
            outcome: 'SUCCESS',
          },
          tx
        );
      }

      return {
        localBusinessDate: localDate,
        processed: results.length,
        assignedCount,
        queuedCount,
        results,
      };
    });
  },

    async manualAssignOrReassign(params: {
    actor: AuthActorContext;
    leadId: string;
    targetStaffId: string;
    reason: string;
    overrideQuota?: boolean;
    requestId: string;
    dateOverride?: Date;
  }): Promise<AllocationRunItemResult> {
    assertPermission(params.actor, PERMISSIONS.LEAD_ASSIGN);
    assertInternalMfa(params.actor);

    if (!params.reason || params.reason.trim().length < 3) {
      throw BadInputError('Explicit reason is required for manual assignment/reassignment');
    }

    return uow.runInTransaction(async (tx) => {
      const policy = await repo.lockPolicyForUpdate(tx);
      const lead = await repo.lockLeadForAllocation(params.leadId, tx);
      if (!lead) throw NotFoundError('Lead not found');

      if (lead.consentOptOut) {
        throw ForbiddenError('Cannot assign a lead that has opted out of contact');
      }

      const localDate = getLocalBusinessDate(params.dateOverride ?? new Date(), policy.businessTimezone);
      const slots = await repo.ensureAndLockStaffCapacities(localDate, tx);
      const target = slots.find((s) => s.staffId === params.targetStaffId);
      if (!target) throw NotFoundError('Target active staff member not found');

      const eligibility = isStaffEligibleForLead(target, lead, policy.skipUnavailableStaff);
      if (!eligibility.eligible && !params.overrideQuota) {
        throw ConflictError(`Staff is not eligible (${eligibility.reason}); pass overrideQuota=true if authorized`);
      }

      const prev = lead.hasActiveAssignment
        ? await repo.endActiveLeadAssignment(lead.id, params.reason.trim(), tx)
        : null;

      if (prev && !policy.allowManualReassign) {
        throw ForbiddenError('Manual reassignment is currently disabled by policy');
      }
      if (prev) {
        assertPermission(params.actor, PERMISSIONS.LEAD_REASSIGN);
      }

      const assignmentType = prev ? 'REASSIGNMENT' : 'MANUAL';
      await repo.commitLeadAssignment(
        {
          leadId: lead.id,
          fromStatus: lead.status,
          staffId: target.staffId,
          assignmentType,
          assignedByUserId: params.actor.userId,
          reason: params.reason.trim(),
          localBusinessDate: localDate,
          incrementDailyQuota: true,
        },
        tx
      );

      await outbox.enqueue(
        buildOutboxEvent({
          eventType: prev ? OUTBOX_EVENT_TYPES.LEAD_REASSIGNED : OUTBOX_EVENT_TYPES.LEAD_ASSIGNED,
          aggregateType: 'Lead',
          aggregateId: lead.id,
          aggregateVersion: lead.version + 1,
          correlationId: params.requestId,
          actorId: params.actor.userId,
          actorType: 'USER',
          payload: {
            referenceCode: lead.referenceCode,
            staffId: target.staffId,
            previousStaffId: prev?.previousStaffId ?? null,
            assignmentType,
          },
        }),
        tx
      );

      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.NOTIFICATION_REQUESTED,
          aggregateType: 'Lead',
          aggregateId: lead.id,
          aggregateVersion: lead.version + 1,
          correlationId: params.requestId,
          actorId: params.actor.userId,
          actorType: 'USER',
          payload: {
            channel: 'IN_APP',
            templateKey: 'LEAD_ASSIGNED',
            recipientUserId: target.userId,
            title: prev ? 'Lead Reassigned to You' : 'New Lead Assigned',
            message: `Lead ${lead.referenceCode} has been assigned to you.`,
            actionUrl: `/staff/leads/${lead.id}`,
          },
        }),
        tx
      );

      await audit.record(
        {
          actorUserId: params.actor.userId,
          actorRoles: params.actor.roles,
          action: prev ? 'lead.reassigned' : 'lead.assigned_manual',
          entityType: 'Lead',
          entityId: lead.id,
          requestId: params.requestId,
          reason: params.reason.trim(),
          diffSummary: {
            staffId: target.staffId,
            previousStaffId: prev?.previousStaffId ?? null,
            overrideQuota: Boolean(params.overrideQuota),
          },
          outcome: 'SUCCESS',
        },
        tx
      );

      return {
        leadId: lead.id,
        referenceCode: lead.referenceCode,
        outcome: 'ASSIGNED',
        assignedStaffId: target.staffId,
        assignedStaffName: target.fullName,
        reason: params.reason.trim(),
      };
    });
  },
  };
}
