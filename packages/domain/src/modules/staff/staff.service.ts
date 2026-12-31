import {
  OUTBOX_EVENT_TYPES,
  PERMISSIONS,
  normalizeIndianPhone,
  type StaffAvailability,
  type UserRole,
} from '@utkarsh/contracts';
import { BadInputError, ConflictError, NotFoundError } from '../../shared/errors.js';
import { generateRandomToken, sha256Hex } from '../../shared/crypto.js';
import { assertInternalMfa, assertPermission, type AuthActorContext } from '../../shared/rbac.js';
import { buildOutboxEvent } from '../../shared/state-machines.js';
import type { AuditRepositoryPort, UnitOfWork } from '../../shared/ports.js';
import type { IdentityRepositoryPort, OutboxStorePort } from '../identity/identity.ports.js';
import type { StaffProfileRecord, StaffRepositoryPort } from './staff.ports.js';

export type StaffService = ReturnType<typeof StaffService>;

export function StaffService(
  uow: UnitOfWork,
  staffRepo: StaffRepositoryPort,
  identityRepo: IdentityRepositoryPort,
  outbox: OutboxStorePort,
  audit: AuditRepositoryPort,
  appUrl: string,
  isProduction: boolean
) {
  return {
    async listStaff(actor: AuthActorContext, localBusinessDate: string, filter?: { availability?: StaffAvailability; teamId?: string; isActive?: boolean }): Promise<{ staff: StaffProfileRecord[]; teams: Array<{ id: string; code: string; name: string; regionCode: string | null }> }> {
    assertPermission(actor, PERMISSIONS.STAFF_READ);
    assertInternalMfa(actor);
    const [staff, teams] = await Promise.all([
      staffRepo.listStaff(localBusinessDate, filter),
      staffRepo.listTeams(),
    ]);
    return { staff, teams };
  },

    async getStaffById(actor: AuthActorContext, staffId: string, localBusinessDate: string): Promise<StaffProfileRecord> {
    assertPermission(actor, PERMISSIONS.STAFF_READ);
    assertInternalMfa(actor);
    const staff = await staffRepo.findStaffById(staffId, localBusinessDate);
    if (!staff) throw NotFoundError('Staff member not found');
    return staff;
  },

    async inviteStaff(params: {
    actor: AuthActorContext;
    email: string;
    fullName: string;
    mobile?: string | null;
    roleCode: UserRole;
    teamId?: string | null;
    regionScopes: string[];
    productScopes: string[];
    dailyQuota: number;
    requestId: string;
  }): Promise<{
    invitationId: string;
    inviteCode: string;
    expiresAt: string;
    testOnlyInviteToken?: string;
  }> {
    assertPermission(params.actor, PERMISSIONS.STAFF_MANAGE);
    assertInternalMfa(params.actor);

    if (params.roleCode === 'CUSTOMER') {
      throw BadInputError('Cannot invite a customer via internal staff invitation');
    }
    if (params.roleCode === 'SUPER_ADMIN' && !params.actor.roles.includes('SUPER_ADMIN')) {
      throw BadInputError('Only SUPER_ADMIN can invite another SUPER_ADMIN');
    }

    const emailNorm = params.email.trim().toLowerCase();
    const existing = await identityRepo.findUserByContact('EMAIL', emailNorm);
    if (existing) {
      throw ConflictError('A user with this email already exists');
    }

    const mobileE164 = params.mobile ? normalizeIndianPhone(params.mobile) : null;
    if (params.mobile && !mobileE164) {
      throw BadInputError('Invalid 10-digit Indian mobile number');
    }

    const rawToken = generateRandomToken(32);
    const tokenHash = sha256Hex(rawToken);
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);

    const invite = await uow.runInTransaction(async (tx) => {
      const created = await staffRepo.createInvitation(
        {
          email: emailNorm,
          fullName: params.fullName.trim(),
          mobileE164,
          roleCode: params.roleCode,
          teamId: params.teamId ?? null,
          regionScopes: params.regionScopes.length > 0 ? params.regionScopes : ['ALL'],
          productScopes: params.productScopes.length > 0 ? params.productScopes : ['ALL'],
          dailyQuota: params.dailyQuota,
          tokenHash,
          invitedByUserId: params.actor.userId,
          expiresAt,
        },
        tx
      );

      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.IDENTITY_STAFF_INVITED,
          aggregateType: 'StaffInvitation',
          aggregateId: created.id,
          aggregateVersion: 1,
          correlationId: params.requestId,
          actorId: params.actor.userId,
          actorType: 'USER',
          payload: { roleCode: params.roleCode },
        }),
        tx
      );

      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.NOTIFICATION_REQUESTED,
          aggregateType: 'StaffInvitation',
          aggregateId: created.id,
          aggregateVersion: 1,
          correlationId: params.requestId,
          actorId: params.actor.userId,
          actorType: 'USER',
          payload: {
            channel: 'EMAIL',
            templateKey: 'STAFF_INVITE',
            recipientContact: emailNorm,
            variables: {
              fullName: params.fullName.trim(),
              inviteUrl: `${appUrl}/auth/accept-invite?token=${encodeURIComponent(rawToken)}`,
            },
          },
        }),
        tx
      );

      await audit.record(
        {
          actorUserId: params.actor.userId,
          actorRoles: params.actor.roles,
          action: 'staff.invited',
          entityType: 'StaffInvitation',
          entityId: created.id,
          requestId: params.requestId,
          diffSummary: { roleCode: params.roleCode, dailyQuota: params.dailyQuota },
          outcome: 'SUCCESS',
        },
        tx
      );

      return created;
    });

    return {
      invitationId: invite.id,
      inviteCode: rawToken,
      expiresAt: expiresAt.toISOString(),
      ...(!isProduction ? { testOnlyInviteToken: rawToken } : {}),
    };
  },

    async updateStaff(params: {
    actor: AuthActorContext;
    staffId: string;
    localBusinessDate: string;
    patch: {
      teamId?: string | null;
      availability?: StaffAvailability;
      dailyQuota?: number;
      maxActiveBacklog?: number;
      regionScopes?: string[];
      productScopes?: string[];
      workingDays?: number[];
      shiftStartLocal?: string;
      shiftEndLocal?: string;
    };
    requestId: string;
  }): Promise<StaffProfileRecord> {
    assertPermission(params.actor, PERMISSIONS.STAFF_MANAGE);
    assertInternalMfa(params.actor);

    const existing = await staffRepo.findStaffById(params.staffId, params.localBusinessDate);
    if (!existing) throw NotFoundError('Staff member not found');

    await uow.runInTransaction(async (tx) => {
      await staffRepo.updateStaffProfile(params.staffId, params.patch, tx);

      if (params.patch.availability && params.patch.availability !== existing.availability) {
        await outbox.enqueue(
          buildOutboxEvent({
            eventType: OUTBOX_EVENT_TYPES.STAFF_AVAILABILITY_CHANGED,
            aggregateType: 'StaffProfile',
            aggregateId: params.staffId,
            aggregateVersion: existing.version + 1,
            correlationId: params.requestId,
            actorId: params.actor.userId,
            actorType: 'USER',
            payload: {
              from: existing.availability,
              to: params.patch.availability,
            },
          }),
          tx
        );
      }

      if (params.patch.dailyQuota !== undefined && params.patch.dailyQuota !== existing.dailyQuota) {
        await outbox.enqueue(
          buildOutboxEvent({
            eventType: OUTBOX_EVENT_TYPES.ALLOCATION_QUOTA_CHANGED,
            aggregateType: 'StaffProfile',
            aggregateId: params.staffId,
            aggregateVersion: existing.version + 1,
            correlationId: params.requestId,
            actorId: params.actor.userId,
            actorType: 'USER',
            payload: {
              fromQuota: existing.dailyQuota,
              toQuota: params.patch.dailyQuota,
            },
          }),
          tx
        );
      }

      await audit.record(
        {
          actorUserId: params.actor.userId,
          actorRoles: params.actor.roles,
          action: 'staff.updated',
          entityType: 'StaffProfile',
          entityId: params.staffId,
          requestId: params.requestId,
          diffSummary: params.patch,
          outcome: 'SUCCESS',
        },
        tx
      );
    });

    return (await staffRepo.findStaffById(params.staffId, params.localBusinessDate))!;
  },

    async deactivateStaff(params: {
    actor: AuthActorContext;
    staffId: string;
    reason: string;
    requestId: string;
  }): Promise<void> {
    assertPermission(params.actor, PERMISSIONS.STAFF_MANAGE);
    assertInternalMfa(params.actor);

    await uow.runInTransaction(async (tx) => {
      const deactivated = await staffRepo.deactivateStaff(params.staffId, tx);
      if (!deactivated) throw NotFoundError('Staff member not found');

      await identityRepo.revokeAllUserSessions(deactivated.userId, 'STAFF_DEACTIVATED', tx);

      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.STAFF_DEACTIVATED,
          aggregateType: 'StaffProfile',
          aggregateId: params.staffId,
          aggregateVersion: 1,
          correlationId: params.requestId,
          actorId: params.actor.userId,
          actorType: 'USER',
          payload: { userId: deactivated.userId },
        }),
        tx
      );

      await audit.record(
        {
          actorUserId: params.actor.userId,
          actorRoles: params.actor.roles,
          action: 'staff.deactivated',
          entityType: 'StaffProfile',
          entityId: params.staffId,
          requestId: params.requestId,
          reason: params.reason,
          outcome: 'SUCCESS',
        },
        tx
      );
    });
  },

    async listRoles(actor: AuthActorContext) {
    assertPermission(actor, PERMISSIONS.STAFF_READ);
    assertInternalMfa(actor);
    return staffRepo.listRolesWithPermissions();
  },

    async saveRole(params: {
    actor: AuthActorContext;
    roleCode: string;
    name: string;
    description: string;
    permissions: string[];
    requestId: string;
  }) {
    assertPermission(params.actor, PERMISSIONS.ROLE_MANAGE);
    assertInternalMfa(params.actor);

    await uow.runInTransaction(async (tx) => {
      await staffRepo.upsertRolePermissions(
        params.roleCode.toUpperCase(),
        params.name,
        params.description,
        params.permissions,
        tx
      );
      await audit.record(
        {
          actorUserId: params.actor.userId,
          actorRoles: params.actor.roles,
          action: 'role.updated',
          entityType: 'Role',
          entityId: params.roleCode.toUpperCase(),
          requestId: params.requestId,
          diffSummary: { permissionsCount: params.permissions.length },
          outcome: 'SUCCESS',
        },
        tx
      );
    });
    return staffRepo.listRolesWithPermissions();
  },
  };
}
