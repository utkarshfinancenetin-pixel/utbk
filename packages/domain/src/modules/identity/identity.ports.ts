import type { OutboxEventEnvelope, Permission, StaffAvailability, UserRole } from '@utkarsh/contracts';
import type { TransactionContext } from '../../shared/ports.js';

export interface UserRecord {
  id: string;
  fullName: string;
  email: string | null;
  mobileE164: string | null;
  passwordHash: string | null;
  status: 'ACTIVE' | 'INVITED' | 'SUSPENDED' | 'DEACTIVATED';
  mfaEnabled: boolean;
  mfaSecretEncrypted: string | null;
  mfaRecoveryHashes: string[];
  roles: UserRole[];
  extraPermissions: Permission[];
  staffProfileId: string | null;
  customerId: string | null;
  regionScopes: string[];
  version: number;
}

export interface SessionRecord {
  id: string;
  userId: string;
  tokenFamilyId: string;
  refreshTokenHash: string;
  csrfTokenHash: string;
  userAgent: string | null;
  ipAddress: string | null;
  mfaVerified: boolean;
  mfaVerifiedAt: string | null;
  expiresAt: string;
  revokedAt: string | null;
  revokeReason: string | null;
  createdAt: string;
  lastSeenAt: string;
}

export interface OtpChallengeRecord {
  id: string;
  contactType: 'MOBILE' | 'EMAIL';
  normalizedContact: string;
  purpose: 'LOGIN' | 'REGISTER' | 'VERIFY_CONTACT' | 'RECOVERY' | 'STEP_UP';
  otpHmacHash: string;
  attemptsCount: number;
  maxAttempts: number;
  expiresAt: string;
  consumedAt: string | null;
  createdAt: string;
}

export interface StaffInvitationRecord {
  id: string;
  email: string;
  fullName: string;
  mobileE164: string | null;
  roleCode: UserRole;
  teamId: string | null;
  regionScopes: string[];
  productScopes: string[];
  dailyQuota: number;
  tokenHash: string;
  expiresAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
}

export interface IdentityRepositoryPort {
  findUserById(userId: string, tx?: TransactionContext): Promise<UserRecord | null>;
  findUserByContact(contactType: 'MOBILE' | 'EMAIL', normalizedValue: string, tx?: TransactionContext): Promise<UserRecord | null>;
  createUser(
    input: {
      fullName: string;
      email?: string | null;
      mobileE164?: string | null;
      passwordHash?: string | null;
      status?: 'ACTIVE' | 'INVITED';
      roles: UserRole[];
      createCustomerProfile?: boolean;
      createStaffProfile?: {
        teamId?: string | null;
        availability?: StaffAvailability;
        dailyQuota?: number;
        regionScopes?: string[];
        productScopes?: string[];
      };
    },
    tx?: TransactionContext
  ): Promise<UserRecord>;
  ensureCustomerProfile(userId: string, fullName: string, mobileE164: string | null, email: string | null, tx?: TransactionContext): Promise<string>;
  upsertVerifiedContact(
    input: { userId: string; contactType: 'MOBILE' | 'EMAIL'; normalizedValue: string; method: string },
    tx?: TransactionContext
  ): Promise<void>;
  updateUserProfile(userId: string, patch: { fullName?: string; preferredLanguage?: string; phone?: string }, tx?: TransactionContext): Promise<void>;
  updatePasswordHash(userId: string, passwordHash: string, tx?: TransactionContext): Promise<void>;
  setMfaSecret(userId: string, encryptedSecret: string, recoveryHashes: string[], enable: boolean, tx?: TransactionContext): Promise<void>;
  updateLastLogin(userId: string, tx?: TransactionContext): Promise<void>;

  createOtpChallenge(
    input: {
      contactType: 'MOBILE' | 'EMAIL';
      normalizedContact: string;
      purpose: 'LOGIN' | 'REGISTER' | 'VERIFY_CONTACT' | 'RECOVERY' | 'STEP_UP';
      otpHmacHash: string;
      expiresAt: Date;
      requestIp?: string | null;
    },
    tx?: TransactionContext
  ): Promise<OtpChallengeRecord>;
  findLatestActiveOtpChallenge(
    contactType: 'MOBILE' | 'EMAIL',
    normalizedContact: string,
    purpose: 'LOGIN' | 'REGISTER' | 'VERIFY_CONTACT' | 'RECOVERY' | 'STEP_UP',
    tx?: TransactionContext
  ): Promise<OtpChallengeRecord | null>;
  incrementOtpAttempts(challengeId: string, tx?: TransactionContext): Promise<number>;
  consumeOtpChallenge(challengeId: string, tx?: TransactionContext): Promise<boolean>;

  createSession(
    input: {
      userId: string;
      tokenFamilyId: string;
      refreshTokenHash: string;
      csrfTokenHash: string;
      userAgent?: string | null;
      ipAddress?: string | null;
      mfaVerified: boolean;
      expiresAt: Date;
    },
    tx?: TransactionContext
  ): Promise<SessionRecord>;
  findSessionById(sessionId: string, tx?: TransactionContext): Promise<SessionRecord | null>;
  findSessionByRefreshHash(refreshTokenHash: string, tx?: TransactionContext): Promise<SessionRecord | null>;
  rotateSessionTokens(
    sessionId: string,
    newRefreshTokenHash: string,
    newCsrfTokenHash: string,
    newExpiresAt: Date,
    tx?: TransactionContext
  ): Promise<SessionRecord | null>;
  markSessionMfaVerified(sessionId: string, tx?: TransactionContext): Promise<void>;
  revokeSession(sessionId: string, reason: string, tx?: TransactionContext): Promise<void>;
  revokeTokenFamily(tokenFamilyId: string, reason: string, tx?: TransactionContext): Promise<void>;
  revokeAllUserSessions(userId: string, reason: string, tx?: TransactionContext): Promise<void>;
  listActiveUserSessions(userId: string, tx?: TransactionContext): Promise<SessionRecord[]>;

  findStaffInvitationByTokenHash(tokenHash: string, tx?: TransactionContext): Promise<StaffInvitationRecord | null>;
  markStaffInvitationAccepted(invitationId: string, tx?: TransactionContext): Promise<void>;
  linkLeadsToCustomerAfterVerification(
    input: { customerId: string; mobileE164?: string | null; email?: string | null },
    tx?: TransactionContext
  ): Promise<number>;
}

export interface OutboxStorePort {
  enqueue(event: OutboxEventEnvelope, tx?: TransactionContext): Promise<void>;
}
