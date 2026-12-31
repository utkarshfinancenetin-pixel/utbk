import { loadServerConfig } from '@utkarsh/config';
import { normalizeIndianPhone } from '@utkarsh/contracts';
import {
  encryptSecret,
  generateTotpSecret,
  hashPassword,
  sha256Hex,
} from '@utkarsh/domain';
import crypto from 'node:crypto';
import {
  PrismaAuditRepository,
  PrismaIdentityRepository,
  PrismaUnitOfWork,
  createPrismaClient,
  runMigrations,
} from './index.js';

async function main() {
  const cfg = loadServerConfig();
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const fullName = process.env.BOOTSTRAP_ADMIN_NAME?.trim() || 'Super Administrator';
  const mobileRaw = process.env.BOOTSTRAP_ADMIN_MOBILE?.trim();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;

  if (!email || !password || password.length < 12) {
    throw new Error(
      'BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD (min 12 chars) are required. Default admin passwords are not allowed.'
    );
  }

  const mobileE164 = mobileRaw ? normalizeIndianPhone(mobileRaw) : null;
  if (mobileRaw && !mobileE164) {
    throw new Error('BOOTSTRAP_ADMIN_MOBILE must be a valid 10-digit Indian mobile number');
  }

  await runMigrations(cfg.databaseUrl);
  const prisma = createPrismaClient(cfg.databaseUrl);

  try {
    const identityRepo = PrismaIdentityRepository(prisma);
    const existing = await identityRepo.findUserByContact('EMAIL', email);
    if (existing) {
      console.log(
        JSON.stringify({
          event: 'bootstrap_admin_skipped',
          reason: 'already_exists',
          email,
          userId: existing.id,
        })
      );
      return;
    }

    const passwordHash = await hashPassword(password);
    const secretBase32 = generateTotpSecret();
    const encryptedMfa = encryptSecret(secretBase32, cfg.auth.mfaEncryptionKey);
    const recoveryCodes = Array.from({ length: 6 }, () =>
      crypto.randomBytes(4).toString('hex').toUpperCase()
    );

    const uow = PrismaUnitOfWork(prisma);
    const auditRepo = PrismaAuditRepository(prisma);

    const created = await uow.runInTransaction(async (tx) => {
      const user = await identityRepo.createUser(
        {
          fullName,
          email,
          mobileE164,
          passwordHash,
          roles: ['SUPER_ADMIN'],
          createStaffProfile: {
            availability: 'OFFLINE',
            dailyQuota: 0,
            regionScopes: ['ALL'],
            productScopes: ['ALL'],
          },
        },
        tx
      );
      await identityRepo.upsertVerifiedContact(
        { userId: user.id, contactType: 'EMAIL', normalizedValue: email, method: 'BOOTSTRAP' },
        tx
      );
      await identityRepo.setMfaSecret(
        user.id,
        encryptedMfa,
        recoveryCodes.map((c) => sha256Hex(`${user.id}:${c}`)),
        false,
        tx
      );
      await auditRepo.record(
        {
          actorUserId: user.id,
          actorRoles: ['SUPER_ADMIN'],
          action: 'identity.bootstrap_super_admin',
          entityType: 'User',
          entityId: user.id,
          reason: 'Controlled CLI bootstrap',
          outcome: 'SUCCESS',
        },
        tx
      );
      return user;
    });

    const otpauthUri = `otpauth://totp/UtkarshFinance:${encodeURIComponent(email)}?secret=${secretBase32}&issuer=UtkarshFinance`;
    console.log(
      JSON.stringify({
        event: 'bootstrap_admin_created',
        userId: created.id,
        email,
        mfaEnabled: true,
        ...(cfg.nodeEnv !== 'production' ? { otpauthUri, recoveryCodes } : {}),
      })
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
