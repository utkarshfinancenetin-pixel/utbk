import crypto from 'node:crypto';
import type { AllocationPolicyDto, AllocationStrategy } from '@utkarsh/contracts';
import type {
  AllocationRepositoryPort,
  StaffCandidateSlot,
  TransactionContext,
} from '@utkarsh/domain';
import { Prisma, type PrismaClient, getPrismaExecutor } from '../client.js';

const DEFAULT_POLICY: AllocationPolicyDto & { roundRobinCursorStaffId: string | null } = {
  id: '00000000-0000-0000-0000-000000000001',
  name: 'default',
  strategy: 'ROUND_ROBIN',
  autoAssignEnabled: true,
  skipUnavailableStaff: true,
  allowManualReassign: true,
  defaultDailyQuota: 10,
  businessTimezone: 'Asia/Kolkata',
  roundRobinCursorStaffId: null,
  version: 1,
};

function parsePolicy(val: unknown): AllocationPolicyDto & { roundRobinCursorStaffId: string | null } {
  const o = val && typeof val === 'object' ? (val as Record<string, unknown>) : {};
  return {
    id: typeof o.id === 'string' ? o.id : DEFAULT_POLICY.id,
    name: typeof o.name === 'string' ? o.name : 'default',
    strategy: (o.strategy as AllocationStrategy) ?? 'ROUND_ROBIN',
    autoAssignEnabled: o.autoAssignEnabled !== false,
    skipUnavailableStaff: o.skipUnavailableStaff !== false,
    allowManualReassign: o.allowManualReassign !== false,
    defaultDailyQuota: typeof o.defaultDailyQuota === 'number' ? o.defaultDailyQuota : 10,
    businessTimezone: typeof o.businessTimezone === 'string' ? o.businessTimezone : 'Asia/Kolkata',
    roundRobinCursorStaffId:
      typeof o.roundRobinCursorStaffId === 'string' ? o.roundRobinCursorStaffId : null,
    version: typeof o.version === 'number' ? o.version : 1,
  };
}

export type PrismaAllocationRepository = AllocationRepositoryPort;

export function PrismaAllocationRepository(prisma: PrismaClient): AllocationRepositoryPort {
  async function savePolicy(
    p: AllocationPolicyDto & { roundRobinCursorStaffId: string | null },
    tx?: TransactionContext
  ) {
    const db = getPrismaExecutor(prisma, tx);
    await db.systemConfig.upsert({
      where: { category_key: { category: 'ALLOCATION_POLICY', key: 'default' } },
      create: {
        category: 'ALLOCATION_POLICY',
        key: 'default',
        isEnabled: p.autoAssignEnabled,
        value: p as unknown as Prisma.InputJsonValue,
      },
      update: {
        isEnabled: p.autoAssignEnabled,
        value: p as unknown as Prisma.InputJsonValue,
      },
    });
  }

  return ({
    async getPolicy(tx?: TransactionContext): Promise<AllocationPolicyDto> {
      const db = getPrismaExecutor(prisma, tx);
      const row = await db.systemConfig.findUnique({
        where: { category_key: { category: 'ALLOCATION_POLICY', key: 'default' } },
      });
      return parsePolicy(row?.value);
    },

    async lockPolicyForUpdate(tx: TransactionContext) {
      const db = getPrismaExecutor(prisma, tx);
      const row = await db.systemConfig.findUnique({
        where: { category_key: { category: 'ALLOCATION_POLICY', key: 'default' } },
      });
      return parsePolicy(row?.value);
    },

    async updatePolicy(
      _policyId: string,
      patch: {
        strategy?: AllocationStrategy;
        autoAssignEnabled?: boolean;
        skipUnavailableStaff?: boolean;
        allowManualReassign?: boolean;
        defaultDailyQuota?: number;
      },
      tx?: TransactionContext
    ): Promise<AllocationPolicyDto> {
      const current = await this.lockPolicyForUpdate(tx!);
      const next = {
        ...current,
        ...(patch.strategy !== undefined ? { strategy: patch.strategy } : {}),
        ...(patch.autoAssignEnabled !== undefined
          ? { autoAssignEnabled: patch.autoAssignEnabled }
          : {}),
        ...(patch.skipUnavailableStaff !== undefined
          ? { skipUnavailableStaff: patch.skipUnavailableStaff }
          : {}),
        ...(patch.allowManualReassign !== undefined
          ? { allowManualReassign: patch.allowManualReassign }
          : {}),
        ...(patch.defaultDailyQuota !== undefined
          ? { defaultDailyQuota: patch.defaultDailyQuota }
          : {}),
        version: current.version + 1,
      };
      await savePolicy(next, tx);
      return next;
    },

    async updateRoundRobinCursor(
      _policyId: string,
      staffId: string,
      tx: TransactionContext
    ): Promise<void> {
      const current = await this.lockPolicyForUpdate(tx);
      await savePolicy({ ...current, roundRobinCursorStaffId: staffId }, tx);
    },

    async isWorkingDay(_localBusinessDate: string): Promise<boolean> {
      return true;
    },

    async claimNextQueuedLeadIds(limit: number, tx: TransactionContext) {
      const db = getPrismaExecutor(prisma, tx);
      const leads = await db.lead.findMany({
        where: {
          status: { in: ['NEW', 'QUEUED'] },
          assignedStaffId: null,
        },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        take: limit,
      });
      return leads.map((l) => ({
        id: l.id,
        referenceCode: l.ref,
        productSlug: l.productSlug,
        stateCode: l.stateCode,
        consentOptOut: l.status === 'WITHDRAWN',
        status: l.status,
        version: 1,
      }));
    },

    async lockLeadForAllocation(leadId: string, tx: TransactionContext) {
      const db = getPrismaExecutor(prisma, tx);
      const l = await db.lead.findUnique({ where: { id: leadId } });
      if (!l) return null;
      return {
        id: l.id,
        referenceCode: l.ref,
        productSlug: l.productSlug,
        stateCode: l.stateCode,
        consentOptOut: l.status === 'WITHDRAWN',
        status: l.status,
        hasActiveAssignment: Boolean(l.assignedStaffId),
        version: 1,
      };
    },

    async ensureAndLockStaffCapacities(
      localBusinessDate: string,
      tx: TransactionContext
    ): Promise<StaffCandidateSlot[]> {
      const db = getPrismaExecutor(prisma, tx);
      const bizDate = new Date(`${localBusinessDate}T00:00:00.000Z`);
      const staffList = await db.staffProfile.findMany({ where: { isActive: true } });
      if (staffList.length === 0) return [];

      const users = await db.user.findMany({
        where: { id: { in: staffList.map((s) => s.userId) }, isActive: true },
        select: { id: true, fullName: true },
      });
      const userMap = new Map(users.map((u) => [u.id, u.fullName]));

      const slots: StaffCandidateSlot[] = [];
      for (const s of staffList) {
        const fullName = userMap.get(s.userId);
        if (!fullName) continue;
        const isSameDay =
          s.quotaDate && s.quotaDate.toISOString().slice(0, 10) === localBusinessDate;
        const assignedToday = isSameDay ? s.assignedToday : 0;
        const activeOpenCount = await db.lead.count({
          where: {
            assignedStaffId: s.userId,
            status: { notIn: ['CONVERTED', 'CLOSED_NOT_INTERESTED', 'UNREACHABLE', 'WITHDRAWN'] },
          },
        });
        if (!isSameDay) {
          await db.staffProfile.update({
            where: { userId: s.userId },
            data: { assignedToday: 0, quotaDate: bizDate },
          });
        }
        slots.push({
          staffId: s.userId,
          userId: s.userId,
          fullName,
          availability: s.availability,
          dailyQuota: s.dailyQuota,
          assignedTodayCount: assignedToday,
          maxActiveBacklog: 10000,
          activeOpenCount,
          regionScopes: s.regionScopes,
          productScopes: s.productScopes,
          onApprovedLeave: s.availability === 'ON_LEAVE',
        });
      }
      return slots;
    },

    async commitLeadAssignment(
      input: {
        leadId: string;
        fromStatus: string;
        staffId: string;
        assignmentType:
          | 'AUTO_ROUND_ROBIN'
          | 'AUTO_LEAST_LOADED'
          | 'AUTO_RANDOMIZED_FAIR'
          | 'MANUAL'
          | 'REASSIGNMENT';
        assignedByUserId?: string | null;
        reason: string;
        localBusinessDate: string;
        incrementDailyQuota: boolean;
      },
      tx: TransactionContext
    ): Promise<void> {
      const db = getPrismaExecutor(prisma, tx);
      await db.lead.update({
        where: { id: input.leadId },
        data: { assignedStaffId: input.staffId, status: 'ASSIGNED' },
      });

      if (input.incrementDailyQuota) {
        const bizDate = new Date(`${input.localBusinessDate}T00:00:00.000Z`);
        await db.staffProfile.updateMany({
          where: { userId: input.staffId },
          data: { assignedToday: { increment: 1 }, quotaDate: bizDate },
        });
      }

      await db.entityEvent.create({
        data: {
          entityType: 'LEAD',
          entityId: input.leadId,
          eventKind: 'ASSIGNMENT',
          visibility: 'INTERNAL',
          actorId: input.assignedByUserId ?? null,
          message: input.reason || `Assigned (${input.assignmentType})`,
          meta: {
            staffId: input.staffId,
            fromStatus: input.fromStatus,
            toStatus: 'ASSIGNED',
            assignmentType: input.assignmentType,
          } as Prisma.InputJsonValue,
        },
      });
    },

    async endActiveLeadAssignment(
      leadId: string,
      endedReason: string,
      tx: TransactionContext
    ): Promise<{ previousStaffId: string } | null> {
      const db = getPrismaExecutor(prisma, tx);
      const lead = await db.lead.findUnique({
        where: { id: leadId },
        select: { assignedStaffId: true },
      });
      if (!lead?.assignedStaffId) return null;
      const previousStaffId = lead.assignedStaffId;
      await db.lead.update({
        where: { id: leadId },
        data: { assignedStaffId: null },
      });
      await db.entityEvent.create({
        data: {
          entityType: 'LEAD',
          entityId: leadId,
          eventKind: 'ASSIGNMENT_ENDED',
          visibility: 'INTERNAL',
          actorId: previousStaffId,
          message: endedReason,
        },
      });
      return { previousStaffId };
    },

    async recordAllocationAttempt(
      input: {
        leadId: string;
        staffId?: string | null;
        status: 'ASSIGNED' | 'QUEUED_NO_CAPACITY' | 'QUEUED_NO_ELIGIBLE' | 'SKIPPED';
        reason: string;
        idempotencyKey: string;
      },
      tx: TransactionContext
    ): Promise<void> {
      const db = getPrismaExecutor(prisma, tx);
      await db.entityEvent.create({
        data: {
          entityType: 'ALLOCATION',
          entityId: input.leadId,
          eventKind: input.status,
          visibility: 'INTERNAL',
          actorId: input.staffId ?? null,
          message: input.reason,
          meta: {
            idempotencyKey: input.idempotencyKey || crypto.randomUUID(),
          } as Prisma.InputJsonValue,
        },
      });
    },

    async listUnassignedQueue(limit = 50) {
      const rows = await prisma.lead.findMany({
        where: { status: { in: ['NEW', 'QUEUED'] }, assignedStaffId: null },
        orderBy: { createdAt: 'asc' },
        take: limit,
      });
      return rows.map((r) => ({
        id: r.id,
        referenceCode: r.ref,
        fullName: r.fullName,
        productSlug: r.productSlug,
        stateCode: r.stateCode,
        cityName: r.city,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
        lastAttemptReason: null,
      }));
    },
  } as any) as AllocationRepositoryPort;
}
