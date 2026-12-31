import type { StaffAvailability, StaffSummaryDto, UserRole } from '@utkarsh/contracts';
import type { TransactionContext } from '../../shared/ports.js';

export interface StaffProfileRecord extends StaffSummaryDto {
  maxActiveBacklog: number;
  workingDays: number[];
  shiftStartLocal: string;
  shiftEndLocal: string;
  timezone: string;
  teamId: string | null;
  supervisorUserId: string | null;
  createdAt: string;
  version: number;
}

export interface StaffRepositoryPort {
  listStaff(localBusinessDate: string, filter?: { availability?: StaffAvailability; teamId?: string; isActive?: boolean }): Promise<StaffProfileRecord[]>;
  findStaffById(staffId: string, localBusinessDate: string, tx?: TransactionContext): Promise<StaffProfileRecord | null>;
  findStaffByUserId(userId: string, localBusinessDate: string, tx?: TransactionContext): Promise<StaffProfileRecord | null>;
  createInvitation(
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
  ): Promise<{ id: string }>;
  updateStaffProfile(
    staffId: string,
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
    },
    tx?: TransactionContext
  ): Promise<void>;
  deactivateStaff(staffId: string, tx?: TransactionContext): Promise<{ userId: string } | null>;
  listRolesWithPermissions(): Promise<Array<{ code: string; name: string; description: string; isSystem: boolean; permissions: string[] }>>;
  upsertRolePermissions(roleCode: string, name: string, description: string, permissions: string[], tx?: TransactionContext): Promise<void>;
  listTeams(): Promise<Array<{ id: string; code: string; name: string; regionCode: string | null }>>;
}
