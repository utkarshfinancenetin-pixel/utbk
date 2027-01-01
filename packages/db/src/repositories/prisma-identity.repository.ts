import crypto from 'node:crypto';
import type { StaffAvailability, UserRole } from '@utkarsh/contracts';
import type {
  IdentityRepositoryPort,
  OtpChallengeRecord,
  SessionRecord,
  StaffInvitationRecord,
  TransactionContext,
  UserRecord,
} from '@utkarsh/domain';
import { Prisma, type PrismaClient, getPrismaExecutor } from '../client.js';

function mapSession(s: {
  id: string;
  userId: string;
  refreshTokenHash: string;
  csrfTokenHash: string;
  mfaVerified: boolean;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}): SessionRecord {
  return {
    id: s.id,
    userId: s.userId,
    tokenFamilyId: s.id,
    refreshTokenHash: s.refreshTokenHash,
    csrfTokenHash: s.csrfTokenHash,
    userAgent: null,
    ipAddress: null,
    mfaVerified: s.mfaVerified,
    mfaVerifiedAt: s.mfaVerified ? s.createdAt.toISOString() : null,
    expiresAt: s.expiresAt.toISOString(),
    revokedAt: s.revokedAt ? s.revokedAt.toISOString() : null,
    revokeReason: null,
    createdAt: s.createdAt.toISOString(),
    lastSeenAt: s.createdAt.toISOString(),
  };
}

export type PrismaIdentityRepository = IdentityRepositoryPort;

export function PrismaIdentityRepository(prisma: PrismaClient): IdentityRepositoryPort {
  async function hydrateUser(
    u: {
      id: string;
      fullName: string;
      role: UserRole;
      roles: string[];
      email: string | null;
      mobile: string | null;
      passwordHash: string | null;
      mfaEnabled: boolean;
      mfaSecretEncrypted: string | null;
      isActive: boolean;
      lastLoginAt: Date | null;
      createdAt: Date;
      updatedAt: Date;
    },
    tx?: TransactionContext
  ): Promise<UserRecord> {
    const db = getPrismaExecutor(prisma, tx);
    const staff = await db.staffProfile.findUnique({ where: { userId: u.id } });
    return {
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      mobileE164: u.mobile,
      passwordHash: u.passwordHash,
      status: u.isActive ? 'ACTIVE' : 'DEACTIVATED',
      mfaEnabled: u.mfaEnabled,
      mfaSecretEncrypted: u.mfaSecretEncrypted,
      mfaRecoveryHashes: [],
      roles: (u.roles?.length ? u.roles : [u.role]) as UserRole[],
      extraPermissions: [],
      regionScopes: staff?.regionScopes ?? ['ALL'],
      staffProfileId: staff?.userId ?? null,
      customerId: u.id,
      version: 1,
    };
  }

  return ({
    async findUserById(userId: string, tx?: TransactionContext): Promise<UserRecord | null> {
      const db = getPrismaExecutor(prisma, tx);
      const u = await db.user.findUnique({ where: { id: userId } });
      return u ? hydrateUser(u, tx) : null;
    },

    async findUserByContact(
      contactType: 'MOBILE' | 'EMAIL',
      normalizedValue: string,
      tx?: TransactionContext
    ): Promise<UserRecord | null> {
      const db = getPrismaExecutor(prisma, tx);
      const u = await db.user.findFirst({
        where:
          contactType === 'EMAIL'
            ? { email: normalizedValue.toLowerCase() }
            : { mobile: normalizedValue },
      });
      return u ? hydrateUser(u, tx) : null;
    },

    async createUser(
      input: {
        fullName: string;
        email?: string | null;
        mobileE164?: string | null;
        passwordHash?: string | null;
        roles: UserRole[];
        mfaEnabled?: boolean;
        mfaSecretEncrypted?: string | null;
        mfaRecoveryHashes?: string[];
        createCustomerProfile?: boolean;
        createStaffProfile?: {
          teamId?: string | null;
          availability: StaffAvailability;
          dailyQuota: number;
          regionScopes: string[];
          productScopes: string[];
        };
      },
      tx?: TransactionContext
    ): Promise<UserRecord> {
      const db = getPrismaExecutor(prisma, tx);
      const primaryRole = input.roles[0] ?? 'CUSTOMER';
      const created = await db.user.create({
        data: {
          fullName: input.fullName,
          role: primaryRole,
          roles: input.roles,
          email: input.email ? input.email.toLowerCase() : null,
          mobile: input.mobileE164 ?? null,
          passwordHash: input.passwordHash ?? null,
          mfaEnabled: Boolean(input.mfaEnabled),
          mfaSecretEncrypted: input.mfaSecretEncrypted ?? null,
          isActive: true,
        },
      });

      if (input.createStaffProfile) {
        await db.staffProfile.create({
          data: {
            userId: created.id,
            teamCode: input.createStaffProfile.teamId ?? null,
            availability: input.createStaffProfile.availability,
            dailyQuota: input.createStaffProfile.dailyQuota,
            regionScopes: input.createStaffProfile.regionScopes,
            productScopes: input.createStaffProfile.productScopes,
            isActive: true,
          },
        });
      }

      return hydrateUser(created, tx);
    },

    async ensureCustomerProfile(userId: string): Promise<string> {
      return userId;
    },

    async upsertVerifiedContact(
      input: {
        userId: string;
        contactType: 'MOBILE' | 'EMAIL';
        normalizedValue: string;
      },
      tx?: TransactionContext
    ): Promise<void> {
      const db = getPrismaExecutor(prisma, tx);
      await db.user.update({
        where: { id: input.userId },
        data:
          input.contactType === 'EMAIL'
            ? { email: input.normalizedValue.toLowerCase(), emailVerifiedAt: new Date() }
            : { mobile: input.normalizedValue, mobileVerifiedAt: new Date() },
      });
    },

    async updateUserProfile(
      userId: string,
      patch: { fullName?: string; preferredLanguage?: string; phone?: string },
      tx?: TransactionContext
    ): Promise<void> {
      const db = getPrismaExecutor(prisma, tx);
      await db.user.update({
        where: { id: userId },
        data: {
          ...(patch.fullName !== undefined ? { fullName: patch.fullName } : {}),
          ...(patch.preferredLanguage !== undefined ? { language: patch.preferredLanguage } : {}),
          ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
        },
      });
    },

    async updatePasswordHash(
      userId: string,
      passwordHash: string,
      tx?: TransactionContext
    ): Promise<void> {
      const db = getPrismaExecutor(prisma, tx);
      await db.user.update({ where: { id: userId }, data: { passwordHash } });
    },

    async setMfaSecret(
      userId: string,
      encryptedSecret: string,
      _recoveryHashes: string[],
      enable: boolean,
      tx?: TransactionContext
    ): Promise<void> {
      const db = getPrismaExecutor(prisma, tx);
      await db.user.update({
        where: { id: userId },
        data: { mfaSecretEncrypted: encryptedSecret, mfaEnabled: enable },
      });
    },

    async updateLastLogin(userId: string, tx?: TransactionContext): Promise<void> {
      const db = getPrismaExecutor(prisma, tx);
      await db.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
    },

    async createOtpChallenge(
      input: {
        contactType: 'MOBILE' | 'EMAIL';
        normalizedContact: string;
        purpose: OtpChallengeRecord['purpose'];
        otpHmacHash: string;
        maxAttempts: number;
        expiresAt: Date;
      },
      tx?: TransactionContext
    ): Promise<OtpChallengeRecord> {
      const db = getPrismaExecutor(prisma, tx);
      const c = await db.otpChallenge.create({
        data: {
          contact: input.normalizedContact,
          purpose: input.purpose,
          otpHash: input.otpHmacHash,
          expiresAt: input.expiresAt,
        },
      });
      return {
        id: c.id,
        contactType: input.contactType,
        normalizedContact: c.contact,
        purpose: input.purpose,
        otpHmacHash: c.otpHash,
        attemptsCount: c.attempts,
        maxAttempts: input.maxAttempts,
        expiresAt: c.expiresAt.toISOString(),
        consumedAt: c.consumedAt ? c.consumedAt.toISOString() : null,
        createdAt: new Date().toISOString(),
      };
    },

    async findLatestActiveOtpChallenge(
      contactType: 'MOBILE' | 'EMAIL',
      normalizedContact: string,
      purpose: OtpChallengeRecord['purpose'],
      tx?: TransactionContext
    ): Promise<OtpChallengeRecord | null> {
      const db = getPrismaExecutor(prisma, tx);
      const c = await db.otpChallenge.findFirst({
        where: {
          contact: normalizedContact,
          purpose,
          consumedAt: null,
          expiresAt: { gt: new Date() },
        },
        orderBy: { expiresAt: 'desc' },
      });
      if (!c) return null;
      return {
        id: c.id,
        contactType,
        normalizedContact: c.contact,
        purpose,
        otpHmacHash: c.otpHash,
        attemptsCount: c.attempts,
        maxAttempts: 5,
        expiresAt: c.expiresAt.toISOString(),
        consumedAt: null,
        createdAt: new Date().toISOString(),
      };
    },

    async incrementOtpAttempts(challengeId: string, tx?: TransactionContext): Promise<number> {
      const db = getPrismaExecutor(prisma, tx);
      const c = await db.otpChallenge.update({
        where: { id: challengeId },
        data: { attempts: { increment: 1 } },
        select: { attempts: true },
      });
      return c.attempts;
    },

    async consumeOtpChallenge(challengeId: string, tx?: TransactionContext): Promise<boolean> {
      const db = getPrismaExecutor(prisma, tx);
      const res = await db.otpChallenge.updateMany({
        where: { id: challengeId, consumedAt: null },
        data: { consumedAt: new Date() },
      });
      return res.count > 0;
    },

    async createSession(
      input: {
        userId: string;
        tokenFamilyId: string;
        refreshTokenHash: string;
        csrfTokenHash: string;
        mfaVerified: boolean;
        expiresAt: Date;
      },
      tx?: TransactionContext
    ): Promise<SessionRecord> {
      const db = getPrismaExecutor(prisma, tx);
      const s = await db.session.create({
        data: {
          userId: input.userId,
          refreshTokenHash: input.refreshTokenHash,
          csrfTokenHash: input.csrfTokenHash,
          mfaVerified: input.mfaVerified,
          expiresAt: input.expiresAt,
        },
      });
      return mapSession(s);
    },

    async findSessionById(sessionId: string, tx?: TransactionContext): Promise<SessionRecord | null> {
      const db = getPrismaExecutor(prisma, tx);
      const s = await db.session.findUnique({ where: { id: sessionId } });
      return s ? mapSession(s) : null;
    },

    async findSessionByRefreshHash(
      refreshTokenHash: string,
      tx?: TransactionContext
    ): Promise<SessionRecord | null> {
      const db = getPrismaExecutor(prisma, tx);
      const s = await db.session.findFirst({ where: { refreshTokenHash } });
      return s ? mapSession(s) : null;
    },

    async rotateSessionTokens(
      sessionId: string,
      newRefreshTokenHash: string,
      newCsrfTokenHash: string,
      newExpiresAt: Date,
      tx?: TransactionContext
    ): Promise<SessionRecord | null> {
      const db = getPrismaExecutor(prisma, tx);
      const s = await db.session.update({
        where: { id: sessionId },
        data: {
          refreshTokenHash: newRefreshTokenHash,
          csrfTokenHash: newCsrfTokenHash,
          expiresAt: newExpiresAt,
        },
      });
      return mapSession(s);
    },

    async markSessionMfaVerified(sessionId: string, tx?: TransactionContext): Promise<void> {
      const db = getPrismaExecutor(prisma, tx);
      await db.session.update({ where: { id: sessionId }, data: { mfaVerified: true } });
    },

    async revokeSession(sessionId: string, _reason: string, tx?: TransactionContext): Promise<void> {
      const db = getPrismaExecutor(prisma, tx);
      await db.session.updateMany({
        where: { id: sessionId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    },

    async revokeTokenFamily(tokenFamilyId: string, _reason: string, tx?: TransactionContext): Promise<void> {
      await this.revokeSession(tokenFamilyId, 'family_revoked', tx);
    },

    async revokeAllUserSessions(userId: string, _reason: string, tx?: TransactionContext): Promise<void> {
      const db = getPrismaExecutor(prisma, tx);
      await db.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    },

    async listActiveUserSessions(userId: string, tx?: TransactionContext): Promise<SessionRecord[]> {
      const db = getPrismaExecutor(prisma, tx);
      const rows = await db.session.findMany({
        where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
        orderBy: { createdAt: 'desc' },
      });
      return rows.map(mapSession);
    },

    async findStaffInvitationByTokenHash(
      tokenHash: string,
      tx?: TransactionContext
    ): Promise<StaffInvitationRecord | null> {
      const db = getPrismaExecutor(prisma, tx);
      const row = await db.systemConfig.findUnique({
        where: { category_key: { category: 'STAFF_INVITE', key: tokenHash } },
      });
      if (!row?.isEnabled || !row.value || typeof row.value !== 'object') return null;
      const v = row.value as Record<string, unknown>;
      return {
        id: typeof v.id === 'string' ? v.id : crypto.randomUUID(),
        tokenHash,
        email: String(v.email ?? ''),
        fullName: String(v.fullName ?? ''),
        mobileE164: typeof v.mobileE164 === 'string' ? v.mobileE164 : null,
        roleCode: (v.roleCode as UserRole) ?? 'STAFF',
        teamId: typeof v.teamId === 'string' ? v.teamId : null,
        regionScopes: Array.isArray(v.regionScopes) ? v.regionScopes.map(String) : ['ALL'],
        productScopes: Array.isArray(v.productScopes) ? v.productScopes.map(String) : ['ALL'],
        dailyQuota: typeof v.dailyQuota === 'number' ? v.dailyQuota : 10,
        expiresAt: typeof v.expiresAt === 'string' ? v.expiresAt : new Date().toISOString(),
        acceptedAt: typeof v.acceptedAt === 'string' ? v.acceptedAt : null,
        revokedAt: null,
      };
    },

    async markStaffInvitationAccepted(invitationId: string, tx?: TransactionContext): Promise<void> {
      const db = getPrismaExecutor(prisma, tx);
      const rows = await db.systemConfig.findMany({ where: { category: 'STAFF_INVITE' } });
      const target = rows.find(
        (r) => (r.value as Record<string, unknown> | null)?.id === invitationId
      );
      if (!target) return;
      await db.systemConfig.update({
        where: { category_key: { category: 'STAFF_INVITE', key: target.key } },
        data: {
          isEnabled: false,
          value: {
            ...(target.value as Record<string, unknown>),
            acceptedAt: new Date().toISOString(),
          } as Prisma.InputJsonValue,
        },
      });
    },

    async linkLeadsToCustomerAfterVerification(): Promise<number> {
      return 0;
    },
  } as any) as IdentityRepositoryPort;
}
