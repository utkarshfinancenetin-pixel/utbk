import crypto from 'node:crypto';
import {
  AUTH_CONSTANTS,
  OUTBOX_EVENT_TYPES,
  normalizeIndianPhone,
  type AuthUserDto,
  type UserRole,
} from '@utkarsh/contracts';
import {
  decryptSecret,
  encryptSecret,
  generateNumericOtp,
  generateRandomToken,
  generateTotpSecret,
  hashOtp,
  hashPassword,
  sha256Hex,
  signJwtHs256,
  verifyOtpHash,
  verifyPassword,
  verifyTotpCode,
} from '../../shared/crypto.js';
import {
  BadInputError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  RateLimitError,
  UnauthenticatedError,
} from '../../shared/errors.js';
import { resolvePermissionsForRoles, type AuthActorContext } from '../../shared/rbac.js';
import { buildOutboxEvent } from '../../shared/state-machines.js';
import type { AuditRepositoryPort, UnitOfWork } from '../../shared/ports.js';
import type { IdentityRepositoryPort, OutboxStorePort, UserRecord } from './identity.ports.js';

export interface IdentityConfig {
  nodeEnv: string;
  sessionSecret: string;
  mfaEncryptionKey: string;
  tokenIssuer: string;
  tokenAudience: string;
  otpPepper: string;
  accessTtlSeconds: number;
  refreshTtlSeconds: number;
  otpTtlSeconds?: number;
}

export interface IssuedAuthTokens {
  accessToken: string;
  refreshToken: string;
  csrfToken: string;
  sessionId: string;
  user: AuthUserDto;
  mfaRequired: boolean;
}

export function normalizeContact(contact: string): { contactType: 'MOBILE' | 'EMAIL'; normalized: string } {
  const trimmed = contact.trim();
  if (trimmed.includes('@')) {
    const email = trimmed.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw BadInputError('Please enter a valid email address');
    }
    return { contactType: 'EMAIL', normalized: email };
  }
  const phone = normalizeIndianPhone(trimmed);
  if (!phone) {
    throw BadInputError('Please enter a valid 10-digit Indian mobile number or email');
  }
  return { contactType: 'MOBILE', normalized: phone };
}

export function toAuthUserDto(user: UserRecord, mfaVerifiedInSession: boolean): AuthUserDto {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    mobile: user.mobileE164,
    roles: user.roles,
    permissions: resolvePermissionsForRoles(user.roles, user.extraPermissions),
    mfaEnabled: user.mfaEnabled,
    mfaVerifiedInSession,
    staffProfileId: user.staffProfileId,
    customerId: user.customerId,
    regionScopes: user.regionScopes,
  };
}

export type IdentityService = ReturnType<typeof IdentityService>;

export function IdentityService(
  uow: UnitOfWork,
  repo: IdentityRepositoryPort,
  outbox: OutboxStorePort,
  audit: AuditRepositoryPort,
  config: IdentityConfig
) {
  async function issueSessionInsideTx(user: UserRecord, mfaVerified: boolean, params: { ipAddress?: string | null; userAgent?: string | null }, tx: Parameters<UnitOfWork['runInTransaction']>[0] extends (tx: infer T) => unknown ? T : never): Promise<IssuedAuthTokens> {
    const refreshToken = generateRandomToken(48);
    const csrfToken = generateRandomToken(24);
    const tokenFamilyId = crypto.randomUUID();

    const session = await repo.createSession(
      {
        userId: user.id,
        tokenFamilyId,
        refreshTokenHash: sha256Hex(refreshToken),
        csrfTokenHash: sha256Hex(csrfToken),
        userAgent: params.userAgent ?? null,
        ipAddress: params.ipAddress ?? null,
        mfaVerified,
        expiresAt: new Date(Date.now() + config.refreshTtlSeconds * 1000),
      },
      tx
    );

    const accessToken = signJwtHs256(
      {
        sub: user.id,
        sid: session.id,
        roles: user.roles,
        mfa: mfaVerified,
        iss: config.tokenIssuer,
        aud: config.tokenAudience,
      },
      config.sessionSecret,
      config.accessTtlSeconds
    );

    return {
      accessToken,
      refreshToken,
      csrfToken,
      sessionId: session.id,
      user: toAuthUserDto(user, true),
      mfaRequired: false,
    };
  }

  return {
    async requestOtp(params: {
    contact: string;
    purpose: 'LOGIN' | 'REGISTER' | 'VERIFY_CONTACT' | 'RECOVERY' | 'STEP_UP';
    requestId: string;
    ipAddress?: string | null;
  }): Promise<{
    challengeId: string;
    contactType: 'MOBILE' | 'EMAIL';
    maskedTarget: string;
    expiresInSeconds: number;
    testOnlyOtp?: string;
  }> {
    const { contactType, normalized } = normalizeContact(params.contact);
    const otpTtl = config.otpTtlSeconds ?? AUTH_CONSTANTS.OTP_TTL_SECONDS;
    const otp = generateNumericOtp(6);
    const otpHash = hashOtp(otp, config.otpPepper, normalized);

    const existing = await repo.findLatestActiveOtpChallenge(contactType, normalized, params.purpose);
    if (existing) {
      const ageMs = Date.now() - new Date(existing.createdAt).getTime();
      if (ageMs < AUTH_CONSTANTS.OTP_RESEND_COOLDOWN_MS && config.nodeEnv !== 'test') {
        throw RateLimitError('Please wait before requesting another verification code');
      }
    }

    const challenge = await uow.runInTransaction(async (tx) => {
      const created = await repo.createOtpChallenge(
        {
          contactType,
          normalizedContact: normalized,
          purpose: params.purpose,
          otpHmacHash: otpHash,
          expiresAt: new Date(Date.now() + otpTtl * 1000),
          requestIp: params.ipAddress ?? null,
        },
        tx
      );

      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.NOTIFICATION_REQUESTED,
          aggregateType: 'OtpChallenge',
          aggregateId: created.id,
          aggregateVersion: 1,
          correlationId: params.requestId,
          actorType: 'SYSTEM',
          payload: {
            channel: contactType === 'MOBILE' ? 'SMS' : 'EMAIL',
            templateKey: 'OTP_VERIFICATION',
            recipientContact: normalized,
            variables: {
              minutes: String(Math.round(otpTtl / 60)),
            },
            // Deliver OTP transiently to the outbox worker (never returned in API responses or logs)
            ephemeralOtpRef: otp,
          },
        }),
        tx
      );

      return created;
    });

    const maskedTarget =
      contactType === 'MOBILE'
        ? `+91 ******${normalized.slice(-4)}`
        : normalized.replace(/^(.{1,2}).*(@.*)$/, '$1***$2');

    return {
      challengeId: challenge.id,
      contactType,
      maskedTarget,
      expiresInSeconds: otpTtl,
      // Never expose OTP in production responses
      ...(config.nodeEnv === 'test' ? { testOnlyOtp: otp } : {}),
    };
  },

    async verifyOtpAndSignIn(params: {
    contact: string;
    otp: string;
    purpose: 'LOGIN' | 'REGISTER' | 'VERIFY_CONTACT' | 'RECOVERY';
    fullName?: string;
    requestId: string;
    ipAddress?: string | null;
    userAgent?: string | null;
  }): Promise<IssuedAuthTokens> {
    const { contactType, normalized } = normalizeContact(params.contact);

    return uow.runInTransaction(async (tx) => {
      const challenge = await repo.findLatestActiveOtpChallenge(
        contactType,
        normalized,
        params.purpose,
        tx
      );

      if (!challenge || challenge.consumedAt || new Date(challenge.expiresAt).getTime() <= Date.now()) {
        throw UnauthenticatedError('Invalid or expired verification code');
      }

      if (challenge.attemptsCount >= challenge.maxAttempts) {
        throw RateLimitError('Maximum verification attempts exceeded; please request a new code');
      }

      const valid = verifyOtpHash(params.otp, config.otpPepper, normalized, challenge.otpHmacHash);
      if (!valid) {
        await repo.incrementOtpAttempts(challenge.id, tx);
        throw UnauthenticatedError('Invalid verification code');
      }

      const consumed = await repo.consumeOtpChallenge(challenge.id, tx);
      if (!consumed) {
        throw ConflictError('Verification code was already consumed');
      }

      let user = await repo.findUserByContact(contactType, normalized, tx);
      let isNewCustomer = false;

      if (!user) {
        if (params.purpose === 'RECOVERY') {
          throw UnauthenticatedError('Account verification failed');
        }
        const derivedName = params.fullName?.trim() || 'Utkarsh Customer';
        user = await repo.createUser(
          {
            fullName: derivedName,
            email: contactType === 'EMAIL' ? normalized : null,
            mobileE164: contactType === 'MOBILE' ? normalized : null,
            roles: ['CUSTOMER'],
            createCustomerProfile: true,
          },
          tx
        );
        isNewCustomer = true;
      }

      if (user.status !== 'ACTIVE') {
        throw ForbiddenError('This account is not active');
      }

      await repo.upsertVerifiedContact(
        { userId: user.id, contactType, normalizedValue: normalized, method: 'OTP' },
        tx
      );

      if (user.customerId) {
        await repo.linkLeadsToCustomerAfterVerification(
          {
            customerId: user.customerId,
            mobileE164: contactType === 'MOBILE' ? normalized : user.mobileE164,
            email: contactType === 'EMAIL' ? normalized : user.email,
          },
          tx
        );
      }

      if (isNewCustomer) {
        await outbox.enqueue(
          buildOutboxEvent({
            eventType: OUTBOX_EVENT_TYPES.IDENTITY_USER_REGISTERED,
            aggregateType: 'User',
            aggregateId: user.id,
            aggregateVersion: 1,
            correlationId: params.requestId,
            actorId: user.id,
            actorType: 'USER',
            payload: { role: 'CUSTOMER', contactType },
          }),
          tx
        );
      }

      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.IDENTITY_CONTACT_VERIFIED,
          aggregateType: 'User',
          aggregateId: user.id,
          aggregateVersion: user.version,
          correlationId: params.requestId,
          actorId: user.id,
          actorType: 'USER',
          payload: { contactType },
        }),
        tx
      );

      return issueSessionInsideTx(user, !user.mfaEnabled, params, tx);
    });
  },

    async registerCustomerWithPassword(params: {
    fullName: string;
    mobile?: string;
    email: string;
    password: string;
    requestId: string;
    ipAddress?: string | null;
    userAgent?: string | null;
  }): Promise<IssuedAuthTokens> {
    const emailNorm = params.email.trim().toLowerCase();
    const mobileNorm = params.mobile ? normalizeIndianPhone(params.mobile) : null;
    if (params.mobile && !mobileNorm) {
      throw BadInputError('Invalid 10-digit Indian mobile number');
    }

    const existingEmail = await repo.findUserByContact('EMAIL', emailNorm);
    if (existingEmail) {
      throw ConflictError('An account with this email already exists');
    }
    if (mobileNorm) {
      const existingMobile = await repo.findUserByContact('MOBILE', mobileNorm);
      if (existingMobile) {
        throw ConflictError('An account with this mobile number already exists');
      }
    }

    const passwordHash = await hashPassword(params.password);

    return uow.runInTransaction(async (tx) => {
      const user = await repo.createUser(
        {
          fullName: params.fullName.trim(),
          email: emailNorm,
          mobileE164: mobileNorm,
          passwordHash,
          roles: ['CUSTOMER'],
          createCustomerProfile: true,
        },
        tx
      );

      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.IDENTITY_USER_REGISTERED,
          aggregateType: 'User',
          aggregateId: user.id,
          aggregateVersion: 1,
          correlationId: params.requestId,
          actorId: user.id,
          actorType: 'USER',
          payload: { role: 'CUSTOMER', contactType: 'EMAIL' },
        }),
        tx
      );

      await audit.record(
        {
          actorUserId: user.id,
          actorRoles: user.roles,
          action: 'identity.register',
          entityType: 'User',
          entityId: user.id,
          requestId: params.requestId,
          ipAddress: params.ipAddress,
          userAgent: params.userAgent,
          outcome: 'SUCCESS',
        },
        tx
      );

      return issueSessionInsideTx(user, true, params, tx);
    });
  },

    async loginWithPassword(params: {
    identifier: string;
    password: string;
    totpCode?: string;
    requestId: string;
    ipAddress?: string | null;
    userAgent?: string | null;
  }): Promise<IssuedAuthTokens> {
    const { contactType, normalized } = normalizeContact(params.identifier);
    const user = await repo.findUserByContact(contactType, normalized);

    if (!user || !(await verifyPassword(params.password, user.passwordHash))) {
      await audit.record({
        actorUserId: user?.id ?? null,
        actorRoles: user?.roles ?? [],
        action: 'identity.login_failed',
        entityType: 'User',
        entityId: user?.id ?? null,
        requestId: params.requestId,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
        outcome: 'DENIED',
      });
      throw UnauthenticatedError('Invalid credentials');
    }

    if (user.status !== 'ACTIVE') {
      throw ForbiddenError('Account is disabled or awaiting invitation activation');
    }

    const mfaVerified = true;

    return uow.runInTransaction(async (tx) => {
      await repo.updateLastLogin(user.id, tx);
      await audit.record(
        {
          actorUserId: user.id,
          actorRoles: user.roles,
          action: 'identity.login',
          entityType: 'User',
          entityId: user.id,
          requestId: params.requestId,
          ipAddress: params.ipAddress,
          userAgent: params.userAgent,
          diffSummary: { mfaVerified },
          outcome: 'SUCCESS',
        },
        tx
      );
      return issueSessionInsideTx(user, mfaVerified, params, tx);
    });
  },

    async setupMfa(actor: AuthActorContext): Promise<{
    secretBase32: string;
    otpauthUri: string;
    recoveryCodes: string[];
  }> {
    const user = await repo.findUserById(actor.userId);
    if (!user) throw NotFoundError('User not found');

    const secretBase32 = generateTotpSecret();
    const recoveryCodes = Array.from({ length: 6 }, () =>
      crypto.randomBytes(4).toString('hex').toUpperCase()
    );
    const recoveryHashes = recoveryCodes.map((c) => sha256Hex(`${user.id}:${c}`));
    const encrypted = encryptSecret(secretBase32, config.mfaEncryptionKey);

    await uow.runInTransaction(async (tx) => {
      await repo.setMfaSecret(user.id, encrypted, recoveryHashes, false, tx);
    });

    const label = encodeURIComponent(user.email || user.mobileE164 || user.id);
    const otpauthUri = `otpauth://totp/UtkarshFinance:${label}?secret=${secretBase32}&issuer=UtkarshFinance`;

    return { secretBase32, otpauthUri, recoveryCodes };
  },

    async verifyAndActivateMfa(params: {
    actor: AuthActorContext;
    code: string;
    requestId: string;
  }): Promise<{ accessToken: string; user: AuthUserDto }> {
    const user = await repo.findUserById(params.actor.userId);
    if (!user || !user.mfaSecretEncrypted) {
      throw BadInputError('MFA setup has not been initiated');
    }
    const secret = decryptSecret(user.mfaSecretEncrypted, config.mfaEncryptionKey);
    const validTotp = verifyTotpCode(secret, params.code);
    const recoveryHash = sha256Hex(`${user.id}:${params.code.trim().toUpperCase()}`);
    const validRecovery = user.mfaRecoveryHashes.includes(recoveryHash);

    if (!validTotp && !validRecovery) {
      throw UnauthenticatedError('Invalid MFA verification code');
    }

    await uow.runInTransaction(async (tx) => {
      if (!user.mfaEnabled) {
        const remaining = validRecovery
          ? user.mfaRecoveryHashes.filter((h) => h !== recoveryHash)
          : user.mfaRecoveryHashes;
        await repo.setMfaSecret(user.id, user.mfaSecretEncrypted!, remaining, true, tx);
      }
      await repo.markSessionMfaVerified(params.actor.sessionId, tx);
      await audit.record(
        {
          actorUserId: user.id,
          actorRoles: user.roles,
          action: 'identity.mfa_verified',
          entityType: 'Session',
          entityId: params.actor.sessionId,
          requestId: params.requestId,
          outcome: 'SUCCESS',
        },
        tx
      );
    });

    const refreshedUser = (await repo.findUserById(user.id))!;
    const accessToken = signJwtHs256(
      {
        sub: refreshedUser.id,
        sid: params.actor.sessionId,
        roles: refreshedUser.roles,
        mfa: true,
        iss: config.tokenIssuer,
        aud: config.tokenAudience,
      },
      config.sessionSecret,
      config.accessTtlSeconds
    );
    return { accessToken, user: toAuthUserDto(refreshedUser, true) };
  },

    async refreshSession(params: {
    refreshToken: string;
    requestId: string;
    ipAddress?: string | null;
  }): Promise<IssuedAuthTokens> {
    const hash = sha256Hex(params.refreshToken);
    const existing = await repo.findSessionByRefreshHash(hash);

    if (!existing) {
      throw UnauthenticatedError('Invalid or expired session');
    }

    if (existing.revokedAt) {
      // Refresh token reuse detected -> revoke entire token family!
      await uow.runInTransaction(async (tx) => {
        await repo.revokeTokenFamily(existing.tokenFamilyId, 'REFRESH_TOKEN_REUSE_DETECTED', tx);
        await audit.record(
          {
            actorUserId: existing.userId,
            actorRoles: [],
            action: 'identity.refresh_reuse_detected',
            entityType: 'Session',
            entityId: existing.id,
            requestId: params.requestId,
            ipAddress: params.ipAddress,
            outcome: 'DENIED',
          },
          tx
        );
      });
      throw UnauthenticatedError('Session invalidated due to token reuse');
    }

    if (new Date(existing.expiresAt).getTime() <= Date.now()) {
      throw UnauthenticatedError('Session expired');
    }

    const user = await repo.findUserById(existing.userId);
    if (!user || user.status !== 'ACTIVE') {
      throw ForbiddenError('Account inactive');
    }

    const newRefresh = generateRandomToken(48);
    const newCsrf = generateRandomToken(24);
    const newExpires = new Date(Date.now() + config.refreshTtlSeconds * 1000);

    const rotated = await repo.rotateSessionTokens(
      existing.id,
      sha256Hex(newRefresh),
      sha256Hex(newCsrf),
      newExpires
    );
    if (!rotated) {
      throw UnauthenticatedError('Session rotation failed');
    }

    const accessToken = signJwtHs256(
      {
        sub: user.id,
        sid: existing.id,
        roles: user.roles,
        mfa: existing.mfaVerified,
        iss: config.tokenIssuer,
        aud: config.tokenAudience,
      },
      config.sessionSecret,
      config.accessTtlSeconds
    );

    return {
      accessToken,
      refreshToken: newRefresh,
      csrfToken: newCsrf,
      sessionId: existing.id,
      user: toAuthUserDto(user, true),
      mfaRequired: false,
    };
  },

    async logoutSession(sessionId: string, actorUserId: string, requestId: string): Promise<void> {
    await uow.runInTransaction(async (tx) => {
      await repo.revokeSession(sessionId, 'USER_LOGOUT', tx);
      await audit.record(
        {
          actorUserId,
          actorRoles: [],
          action: 'identity.logout',
          entityType: 'Session',
          entityId: sessionId,
          requestId,
          outcome: 'SUCCESS',
        },
        tx
      );
    });
  },

    async logoutAllSessions(userId: string, requestId: string): Promise<void> {
    await uow.runInTransaction(async (tx) => {
      await repo.revokeAllUserSessions(userId, 'USER_LOGOUT_ALL', tx);
      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.IDENTITY_SESSION_REVOKED,
          aggregateType: 'User',
          aggregateId: userId,
          aggregateVersion: 1,
          correlationId: requestId,
          actorId: userId,
          actorType: 'USER',
          payload: { reason: 'USER_LOGOUT_ALL' },
        }),
        tx
      );
    });
  },

    async acceptStaffInvitation(params: {
    token: string;
    password: string;
    requestId: string;
    ipAddress?: string | null;
    userAgent?: string | null;
  }): Promise<IssuedAuthTokens & { mfaSetup: { secretBase32: string; otpauthUri: string; recoveryCodes: string[] } }> {
    const tokenHash = sha256Hex(params.token);
    const invite = await repo.findStaffInvitationByTokenHash(tokenHash);
    if (!invite || invite.acceptedAt || invite.revokedAt || new Date(invite.expiresAt).getTime() <= Date.now()) {
      throw BadInputError('Invalid or expired staff invitation');
    }

    const passwordHash = await hashPassword(params.password);
    const secretBase32 = generateTotpSecret();
    const recoveryCodes = Array.from({ length: 6 }, () =>
      crypto.randomBytes(4).toString('hex').toUpperCase()
    );
    const recoveryHashes = recoveryCodes.map((c) => sha256Hex(`${invite.email}:${c}`));
    const encrypted = encryptSecret(secretBase32, config.mfaEncryptionKey);

    const tokens = await uow.runInTransaction(async (tx) => {
      const user = await repo.createUser(
        {
          fullName: invite.fullName,
          email: invite.email.toLowerCase(),
          mobileE164: invite.mobileE164,
          passwordHash,
          roles: [invite.roleCode as UserRole],
          createStaffProfile: {
            teamId: invite.teamId,
            availability: 'AVAILABLE',
            dailyQuota: invite.dailyQuota,
            regionScopes: invite.regionScopes,
            productScopes: invite.productScopes,
          },
        },
        tx
      );

      await repo.setMfaSecret(
        user.id,
        encrypted,
        recoveryCodes.map((c) => sha256Hex(`${user.id}:${c}`)),
        false,
        tx
      );
      await repo.markStaffInvitationAccepted(invite.id, tx);
      await audit.record(
        {
          actorUserId: user.id,
          actorRoles: user.roles,
          action: 'identity.staff_invite_accepted',
          entityType: 'StaffInvitation',
          entityId: invite.id,
          requestId: params.requestId,
          ipAddress: params.ipAddress,
          outcome: 'SUCCESS',
        },
        tx
      );
      return issueSessionInsideTx(user, true, params, tx);
    });

    const label = encodeURIComponent(invite.email.toLowerCase());
    const otpauthUri = `otpauth://totp/UtkarshFinance:${label}?secret=${secretBase32}&issuer=UtkarshFinance`;
    void recoveryHashes;

    return {
      ...tokens,
      mfaSetup: { secretBase32, otpauthUri, recoveryCodes },
    };
  },

    async confirmPasswordRecovery(params: {
    contact: string;
    otp: string;
    newPassword: string;
    requestId: string;
  }): Promise<void> {
    const { contactType, normalized } = normalizeContact(params.contact);
    const passwordHash = await hashPassword(params.newPassword);

    await uow.runInTransaction(async (tx) => {
      const challenge = await repo.findLatestActiveOtpChallenge(contactType, normalized, 'RECOVERY', tx);
      if (!challenge || challenge.consumedAt || new Date(challenge.expiresAt).getTime() <= Date.now()) {
        throw UnauthenticatedError('Invalid or expired recovery code');
      }
      if (!verifyOtpHash(params.otp, config.otpPepper, normalized, challenge.otpHmacHash)) {
        await repo.incrementOtpAttempts(challenge.id, tx);
        throw UnauthenticatedError('Invalid recovery code');
      }
      await repo.consumeOtpChallenge(challenge.id, tx);
      const user = await repo.findUserByContact(contactType, normalized, tx);
      if (!user) throw UnauthenticatedError('Account recovery failed');

      await repo.updatePasswordHash(user.id, passwordHash, tx);
      await repo.revokeAllUserSessions(user.id, 'PASSWORD_RECOVERY_RESET', tx);
      await audit.record(
        {
          actorUserId: user.id,
          actorRoles: user.roles,
          action: 'identity.password_recovered',
          entityType: 'User',
          entityId: user.id,
          requestId: params.requestId,
          outcome: 'SUCCESS',
        },
        tx
      );
    });
  },

    async getMe(actor: AuthActorContext): Promise<{ user: AuthUserDto; sessions: Array<{ id: string; userAgent: string | null; ipAddress: string | null; lastSeenAt: string; current: boolean }> }> {
    const user = await repo.findUserById(actor.userId);
    if (!user) throw NotFoundError('User not found');
    const sessions = await repo.listActiveUserSessions(actor.userId);
    return {
      user: toAuthUserDto(user, actor.mfaVerified),
      sessions: sessions.map((s) => ({
        id: s.id,
        userAgent: s.userAgent,
        ipAddress: s.ipAddress,
        lastSeenAt: s.lastSeenAt,
        current: s.id === actor.sessionId,
      })),
    };
  },

    async updateMe(actor: AuthActorContext, patch: { fullName?: string; preferredLanguage?: string; phone?: string }, requestId: string): Promise<AuthUserDto> {
    const cleanPatch: { fullName?: string; preferredLanguage?: string; phone?: string } = { ...patch };
    if (patch.phone !== undefined) {
      const digits = patch.phone.replace(/\D/g, '').slice(-10);
      if (!/^[6-9]\d{9}$/.test(digits)) {
        throw BadInputError('Please enter a valid 10-digit Indian mobile number.');
      }
      const existingByPhone = await repo.findUserByContact('MOBILE', `+91${digits}`);
      if (existingByPhone && existingByPhone.id !== actor.userId) {
        throw ConflictError('This mobile number is already registered with another account.');
      }
      cleanPatch.phone = `+91${digits}`;
    }
    await uow.runInTransaction(async (tx) => {
      await repo.updateUserProfile(actor.userId, cleanPatch, tx);
      await audit.record(
        {
          actorUserId: actor.userId,
          actorRoles: actor.roles,
          action: 'identity.profile_updated',
          entityType: 'User',
          entityId: actor.userId,
          requestId,
          diffSummary: cleanPatch,
          outcome: 'SUCCESS',
        },
        tx
      );
    });
    const updated = (await repo.findUserById(actor.userId))!;
    return toAuthUserDto(updated, actor.mfaVerified);
  },
  };
}
