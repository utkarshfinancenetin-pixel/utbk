import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Redis } from 'ioredis';
import { validateServerConfig } from '@utkarsh/config';
import {
  PrismaAuditRepository,
  PrismaIdentityRepository,
  PrismaUnitOfWork,
  createPrismaClient,
  runMigrations,
  type PrismaClient,
} from '@utkarsh/db';
import {
  encryptSecret,
  generateTotpCode,
  generateTotpSecret,
  hashPassword,
  sha256Hex,
} from '@utkarsh/domain';
import { createApp } from '../src/app.js';

describe('Milestone 2 PostgreSQL + Redis Integration', () => {
  const config = validateServerConfig({
    NODE_ENV: 'test',
    DATABASE_URL: process.env.DATABASE_URL || 'postgresql://utkarsh:utkarsh_dev_pw@localhost:55432/utkarsh_finance',
    REDIS_URL: process.env.REDIS_URL || 'redis://localhost:56379',
    META_APP_SECRET: 'test-meta-secret-123',
    META_WEBHOOK_VERIFY_TOKEN: 'test-verify-token',
  });

  let prisma: PrismaClient;
  let redis: Redis;
  let app: ReturnType<typeof createApp>;
  let adminEmail: string;
  let adminTotpSecret: string;

  beforeAll(async () => {
    prisma = createPrismaClient(config.databaseUrl);
    redis = new Redis(config.redisUrl, { maxRetriesPerRequest: null });
    await runMigrations(config.databaseUrl);
    app = createApp({ config, prisma, redis });

    const identityRepo = PrismaIdentityRepository(prisma);
    const uow = PrismaUnitOfWork(prisma);
    const auditRepo = PrismaAuditRepository(prisma);
    adminEmail = `int.admin.${Date.now()}@sandbox.utkarshfinance.test`;
    adminTotpSecret = generateTotpSecret();
    const passHash = await hashPassword('AdminStrong!2026');

    await uow.runInTransaction(async (tx) => {
      const user = await identityRepo.createUser(
        {
          fullName: 'Integration Admin',
          email: adminEmail,
          passwordHash: passHash,
          roles: ['ADMIN'],
          createStaffProfile: {
            availability: 'AVAILABLE',
            dailyQuota: 10,
            regionScopes: ['ALL'],
            productScopes: ['ALL'],
          },
        },
        tx
      );
      await identityRepo.setMfaSecret(
        user.id,
        encryptSecret(adminTotpSecret, config.auth.mfaEncryptionKey),
        [sha256Hex(`${user.id}:RECOVERY1`)],
        true,
        tx
      );
      await auditRepo.record(
        {
          actorUserId: user.id,
          actorRoles: ['ADMIN'],
          action: 'test.setup',
          entityType: 'User',
          entityId: user.id,
          outcome: 'SUCCESS',
        },
        tx
      );
    });
  });

  afterAll(async () => {
    await redis.quit().catch(() => {});
    await prisma.$disconnect().catch(() => {});
  });

  it('captures public enquiry atomically with outbox event and flags duplicate phone candidate', async () => {
    const uniqueMobile = `98${String(Math.floor(10000000 + Math.random() * 89999999))}`;
    const first = await request(app)
      .post('/api/v1/public/enquiries')
      .send({
        fullName: 'Test Applicant One',
        phone: uniqueMobile,
        email: `app1.${uniqueMobile}@sandbox.test`,
        loanType: 'MSME Loan',
        loanAmount: 500000,
        stateCode: 'GJ',
        city: 'Ahmedabad',
        consentContact: true,
      });

    expect(first.status).toBe(201);
    expect(first.body.data.referenceCode).toMatch(/^UTK-LEAD-\d{4}-\d{6}$/);
    expect(first.body.data.status).toBe('QUEUED');

    const outboxRows = await prisma.outboxEvent.findMany({
      where: { aggregateId: first.body.data.leadId },
      select: { eventType: true },
    });
    expect(outboxRows.some((r) => r.eventType === 'lead.created.v1')).toBe(true);

    const dup = await request(app)
      .post('/api/v1/public/enquiries')
      .send({
        fullName: 'Test Applicant Duplicate',
        phone: uniqueMobile,
        loanType: 'Personal Loan',
        loanAmount: 200000,
        consentContact: true,
      });

    expect(dup.status).toBe(201);
    expect(dup.body.data.status).toBe('DUPLICATE_REVIEW');
  });

  it('enforces OTP login, links matching lead, enforces CSRF, and detects refresh token reuse', async () => {
    const mobile = `97${String(Math.floor(10000000 + Math.random() * 89999999))}`;

    // Submit public enquiry before customer registers
    const enquiry = await request(app)
      .post('/api/v1/public/enquiries')
      .send({
        fullName: 'Pre-Register Applicant',
        phone: mobile,
        loanType: 'Personal Loan',
        loanAmount: 250000,
        consentContact: true,
      });
    expect(enquiry.status).toBe(201);

    const otpReq = await request(app)
      .post('/api/v1/auth/otp/request')
      .send({ contact: mobile, purpose: 'LOGIN' });
    expect(otpReq.status).toBe(200);
    expect(otpReq.body.data.testOnlyOtp).toMatch(/^\d{6}$/);

    const verifyRes = await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({
        contact: mobile,
        otp: otpReq.body.data.testOnlyOtp,
        purpose: 'LOGIN',
        fullName: 'Pre-Register Applicant',
      });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.user.roles).toContain('CUSTOMER');

    // Verify pre-existing lead got linked to verified customer
    const linkedLead = await prisma.lead.findUnique({
      where: { id: enquiry.body.data.leadId },
      select: { customerId: true },
    });
    expect(linkedLead?.customerId).toBe(verifyRes.body.data.user.customerId);

    const setCookies = verifyRes.headers['set-cookie'] as unknown as string[];
    const cookieHeader = setCookies.map((c) => c.split(';')[0]).join('; ');
    const csrfCookie = setCookies.find((c) => c.startsWith('utk_csrf='))!;
    const csrfVal = decodeURIComponent(csrfCookie.split(';')[0]!.split('=')[1]!);
    const refreshCookie1 = setCookies.find((c) => c.startsWith('utk_refresh='))!;
    const refreshVal1 = decodeURIComponent(refreshCookie1.split(';')[0]!.split('=')[1]!);

    // Cookie mutation WITHOUT CSRF must be blocked (403)
    const noCsrfPatch = await request(app)
      .patch('/api/v1/me')
      .set('Cookie', cookieHeader)
      .send({ preferredLanguage: 'hi' });
    expect(noCsrfPatch.status).toBe(403);

    // Cookie mutation WITH valid CSRF succeeds
    const validPatch = await request(app)
      .patch('/api/v1/me')
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrfVal)
      .send({ preferredLanguage: 'hi' });
    expect(validPatch.status).toBe(200);

    // Customer cannot access admin leads endpoint (403)
    const customerAdminAttempt = await request(app)
      .get('/api/v1/admin/leads')
      .set('Cookie', cookieHeader);
    expect(customerAdminAttempt.status).toBe(403);

    // Refresh rotation
    const refreshRes1 = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookieHeader)
      .set('X-CSRF-Token', csrfVal)
      .send({});
    expect(refreshRes1.status).toBe(200);

    // Replaying old refresh token triggers family revocation (401)
    const replayRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: refreshVal1 });
    expect(replayRes.status).toBe(401);
  });

  it('verifies Meta webhook signature and deduplicates replays, plus allows Admin MFA CRM access', async () => {
    const leadgenId = `meta_lg_${Date.now()}`;
    const payload = {
      object: 'page',
      entry: [
        {
          id: 'page_1',
          changes: [{ field: 'leadgen', value: { leadgen_id: leadgenId, form_id: 'f1', ad_id: 'ad1' } }],
        },
      ],
    };
    const raw = JSON.stringify(payload);
    const badRes = await request(app)
      .post('/api/v1/webhooks/meta')
      .set('Content-Type', 'application/json')
      .set('x-hub-signature-256', 'sha256=invalid')
      .send(raw);
    expect(badRes.status).toBe(403);

    const goodSig = 'sha256=' + crypto.createHmac('sha256', config.meta.appSecret).update(raw).digest('hex');
    const goodRes1 = await request(app)
      .post('/api/v1/webhooks/meta')
      .set('Content-Type', 'application/json')
      .set('x-hub-signature-256', goodSig)
      .send(raw);
    expect(goodRes1.status).toBe(200);

    const replayRes = await request(app)
      .post('/api/v1/webhooks/meta')
      .set('Content-Type', 'application/json')
      .set('x-hub-signature-256', goodSig)
      .send(raw);
    expect(replayRes.status).toBe(200);

    // Admin login with TOTP
    const code = generateTotpCode(adminTotpSecret);
    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: adminEmail, password: 'AdminStrong!2026', totpCode: code });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.data.mfaRequired).toBe(false);

    const token = adminLogin.body.data.accessToken as string;
    const leadsList = await request(app)
      .get('/api/v1/admin/leads?limit=5')
      .set('Authorization', `Bearer ${token}`);
    expect(leadsList.status).toBe(200);
    expect(Array.isArray(leadsList.body.data.items)).toBe(true);

    // CSV Dry-Run Preview
    const csvPreview = await request(app)
      .post('/api/v1/admin/leads/imports')
      .set('Authorization', `Bearer ${token}`)
      .send({
        dryRun: true,
        filename: 'test.csv',
        csvText: `full_name,phone,product,loan_amount,state\nCSV Person,9811122233,msme-loan,300000,GJ\nBad Row,123,msme-loan,100,GJ`,
      });
    expect(csvPreview.status).toBe(200);
    expect(csvPreview.body.data.validCount).toBe(1);
    expect(csvPreview.body.data.errorCount).toBe(1);
  });
});
