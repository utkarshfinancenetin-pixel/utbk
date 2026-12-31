import crypto from 'node:crypto';
import type { StaffAvailability, UserRole } from '@utkarsh/contracts';
import type { StaffProfileRecord, StaffRepositoryPort, TransactionContext } from '@utkarsh/domain';
import { Prisma, type PrismaClient, getPrismaExecutor } from '../client.js';

const TERMINAL_LEAD_STATUSES = [
  'CONVERTED',
  'CLOSED_NOT_INTERESTED',
  'UNREACHABLE',
  'WITHDRAWN',
] as const;

export type PrismaStaffRepository = StaffRepositoryPort;

export function PrismaStaffRepository(prisma: PrismaClient): StaffRepositoryPort {
  async function hydrateStaff(
    profiles: Array<{
      userId: string;
      teamCode: string | null;
      availability: StaffAvailability;
      dailyQuota: number;
      assignedToday: number;
      quotaDate: Date | null;
      regionScopes: string[];
      productScopes: string[];
      isActive: boolean;
    }>,
    localBusinessDate: string,
    tx?: TransactionContext
  ): Promise<StaffProfileRecord[]> {
    if (profiles.length === 0) return [];
    const db = getPrismaExecutor(prisma, tx);
    const userIds = profiles.map((p) => p.userId);
    const users = await db.user.findMany({ where: { id: { in: userIds } } });
    const userMap = new Map(users.map((u) => [u.id, u]));

    const result: StaffProfileRecord[] = [];
    for (const p of profiles) {
      const u = userMap.get(p.userId);
      if (!u) continue;
      const isToday =
        p.quotaDate && p.quotaDate.toISOString().slice(0, 10) === localBusinessDate;
      const activeOpenCount = await db.lead.count({
        where: {
          assignedStaffId: p.userId,
          status: { notIn: [...TERMINAL_LEAD_STATUSES] },
        },
      });
      result.push({
        id: p.userId,
        userId: p.userId,
        fullName: u.fullName,
        email: u.email ?? '',
        mobile: u.mobile,
        role: (u.role as UserRole) ?? 'STAFF',
        teamId: p.teamCode,
        teamName: p.teamCode,
        supervisorUserId: null,
        availability: p.availability,
        dailyQuota: p.dailyQuota,
        assignedTodayCount: isToday ? p.assignedToday : 0,
        maxActiveBacklog: 50,
        activeOpenCount,
        regionScopes: p.regionScopes,
        productScopes: p.productScopes,
        workingDays: [1, 2, 3, 4, 5, 6],
        shiftStartLocal: '09:30',
        shiftEndLocal: '18:30',
        timezone: 'Asia/Kolkata',
        isActive: p.isActive,
        createdAt: u.createdAt.toISOString(),
        version: 1,
      });
    }
    return result;
  }

  return {
    async listStaff(
      localBusinessDate: string,
      filter?: { availability?: StaffAvailability; teamId?: string; isActive?: boolean }
    ): Promise<StaffProfileRecord[]> {
      const rows = await prisma.staffProfile.findMany({
        where: {
          ...(filter?.availability ? { availability: filter.availability } : {}),
          ...(filter?.teamId ? { teamCode: filter.teamId } : {}),
          ...(filter?.isActive !== undefined ? { isActive: filter.isActive } : {}),
        },
        orderBy: [{ isActive: 'desc' }, { userId: 'asc' }],
      });
      return hydrateStaff(rows, localBusinessDate);
    },

    async findStaffById(
      staffId: string,
      localBusinessDate: string,
      tx?: TransactionContext
    ): Promise<StaffProfileRecord | null> {
      const db = getPrismaExecutor(prisma, tx);
      const row = await db.staffProfile.findUnique({ where: { userId: staffId } });
      if (!row) return null;
      return (await hydrateStaff([row], localBusinessDate, tx))[0] ?? null;
    },

    async findStaffByUserId(
      userId: string,
      localBusinessDate: string,
      tx?: TransactionContext
    ): Promise<StaffProfileRecord | null> {
      return this.findStaffById(userId, localBusinessDate, tx);
    },

    async createInvitation(
      input: {
        email: string;
        fullName: string;
        mobileE164?: string | null;
        roleCode: UserRole;
        teamId?: string | null;
        regionScopes: string[];
        productScopes: string[];
        dailyQuota: number;
        tokenHash: string;
        invitedByUserId: string;
        expiresAt: Date;
      },
      tx?: TransactionContext
    ): Promise<{ id: string }> {
      const db = getPrismaExecutor(prisma, tx);
      const id = crypto.randomUUID();
      await db.systemConfig.create({
        data: {
          category: 'STAFF_INVITE',
          key: input.tokenHash,
          isEnabled: true,
          value: {
            id,
            email: input.email,
            fullName: input.fullName,
            mobileE164: input.mobileE164 ?? null,
            roleCode: input.roleCode,
            teamId: input.teamId ?? null,
            regionScopes: input.regionScopes,
            productScopes: input.productScopes,
            dailyQuota: input.dailyQuota,
            invitedByUserId: input.invitedByUserId,
            expiresAt: input.expiresAt.toISOString(),
            acceptedAt: null,
          } as Prisma.InputJsonValue,
        },
      });
      return { id };
    },

    async updateStaffProfile(
      staffId: string,
      patch: {
        teamId?: string | null;
        availability?: StaffAvailability;
        dailyQuota?: number;
        maxActiveBacklog?: number;
        regionScopes?: string[];
        productScopes?: string[];
      },
      tx?: TransactionContext
    ): Promise<void> {
      const db = getPrismaExecutor(prisma, tx);
      await db.staffProfile.update({
        where: { userId: staffId },
        data: {
          ...(patch.teamId !== undefined ? { teamCode: patch.teamId } : {}),
          ...(patch.availability !== undefined ? { availability: patch.availability } : {}),
          ...(patch.dailyQuota !== undefined ? { dailyQuota: patch.dailyQuota } : {}),
          ...(patch.regionScopes !== undefined ? { regionScopes: patch.regionScopes } : {}),
          ...(patch.productScopes !== undefined ? { productScopes: patch.productScopes } : {}),
        },
      });
    },

    async deactivateStaff(
      staffId: string,
      tx?: TransactionContext
    ): Promise<{ userId: string } | null> {
      const db = getPrismaExecutor(prisma, tx);
      const existing = await db.staffProfile.findFirst({
        where: { userId: staffId, isActive: true },
        select: { userId: true },
      });
      if (!existing) return null;

      await db.staffProfile.update({
        where: { userId: staffId },
        data: { isActive: false, availability: 'INACTIVE' },
      });
      await db.user.update({
        where: { id: staffId },
        data: { isActive: false },
      });
      return { userId: staffId };
    },

    async listRolesWithPermissions() {
      const roles = await prisma.role.findMany({
        orderBy: [{ isSystem: 'desc' }, { code: 'asc' }],
      });
      return roles.map((r) => ({
        code: r.code,
        name: r.name,
        description: '',
        isSystem: r.isSystem,
        permissions: r.permissions,
      }));
    },

    async upsertRolePermissions(
      roleCode: string,
      name: string,
      _description: string,
      permissions: string[],
      tx?: TransactionContext
    ) {
      const db = getPrismaExecutor(prisma, tx);
      await db.role.upsert({
        where: { code: roleCode },
        create: { code: roleCode, name, permissions, isSystem: false },
        update: { name, permissions },
      });
    },

    async listTeams() {
      return [];
    },
  };
}
