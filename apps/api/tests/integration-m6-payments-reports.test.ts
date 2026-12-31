import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Redis } from 'ioredis';
import { validateServerConfig } from '@utkarsh/config';
import {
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
import { SandboxPaymentGatewayAdapter } from '@utkarsh/integrations';
import { createApp } from '../src/app.js';

describe('Milestone 6: Conditional Payments, Receipts, Lender Outcomes, Analytics & CSV Safety', () => {
  const dbUrl =
    process.env.DATABASE_URL || 'postgresql://utkarsh:utkarsh_dev_pw@localhost:55432/utkarsh_finance';
  const redisUrl = process.env.REDIS_URL || 'redis://localhost:56379';
  const webhookSecret = 'test_payment_hmac_secret_32bytes_min';

  const safeConfig = validateServerConfig({
    NODE_ENV: 'test',
    DATABASE_URL: dbUrl,
    REDIS_URL: redisUrl,
  });
  const sandboxPayConfig = validateServerConfig({
    NODE_ENV: 'test',
    DATABASE_URL: dbUrl,
    REDIS_URL: redisUrl,
    FEATURE_CUSTOMER_PAYMENT_COLLECTION: 'true',
    PAYMENT_PROVIDER: 'sandbox',
    PAYMENT_WEBHOOK_SECRET_REF: webhookSecret,
    FEATURE_LENDER_HANDOFF: 'true',
    LENDER_API_SECRET_REF: 'sandbox_lender_secret',
  });

  let prisma: PrismaClient;
  let redis: Redis;
  let safeApp: ReturnType<typeof createApp>;
  let sandboxApp: ReturnType<typeof createApp>;
  let custAToken: string;
  let custBToken: string;
  let adminToken: string;
  let custACustomerId: string;

  beforeAll(async () => {
    prisma = createPrismaClient(dbUrl);
    redis = new Redis(redisUrl, { maxRetriesPerRequest: null });
    await runMigrations(dbUrl);
    safeApp = createApp({ config: safeConfig, prisma, redis });
    sandboxApp = createApp({ config: sandboxPayConfig, prisma, redis });

    const uow = PrismaUnitOfWork(prisma);
    const identityRepo = PrismaIdentityRepository(prisma);
    const passHash = await hashPassword('M6Pass!2026');
    const ts = Date.now();
    const custAEmail = `m6custa.${ts}@sandbox.test`;
    const custBEmail = `m6custb.${ts}@sandbox.test`;
    const adminEmail = `m6admin.${ts}@sandbox.test`;
    const admSecret = generateTotpSecret();

    await uow.runInTransaction(async (tx) => {
      const ca = await identityRepo.createUser(
        {
          fullName: 'M6 Borrower A',
          email: custAEmail,
          mobileE164: `+9197${String(ts).slice(-8)}`,
          passwordHash: passHash,
          roles: ['CUSTOMER'],
          createCustomerProfile: true,
        },
        tx
      );
      custACustomerId = ca.customerId!;

      await identityRepo.createUser(
        {
          fullName: 'M6 Borrower B',
          email: custBEmail,
          passwordHash: passHash,
          roles: ['CUSTOMER'],
          createCustomerProfile: true,
        },
        tx
      );

      const adm = await identityRepo.createUser(
        {
          fullName: 'M6 Finance Admin',
          email: adminEmail,
          passwordHash: passHash,
          roles: ['SUPER_ADMIN'],
          createStaffProfile: { availability: 'AVAILABLE', dailyQuota: 10 },
        },
        tx
      );
      await identityRepo.setMfaSecret(
        adm.id,
        encryptSecret(admSecret, safeConfig.auth.mfaEncryptionKey),
        [sha256Hex(`${adm.id}:R1`)],
        true,
        tx
      );
    });

    const [la, lb, ladm] = await Promise.all([
      request(sandboxApp).post('/api/v1/auth/login').send({ identifier: custAEmail, password: 'M6Pass!2026' }),
      request(sandboxApp).post('/api/v1/auth/login').send({ identifier: custBEmail, password: 'M6Pass!2026' }),
      request(sandboxApp)
        .post('/api/v1/auth/login')
        .send({ identifier: adminEmail, password: 'M6Pass!2026', totpCode: generateTotpCode(admSecret) }),
    ]);

    custAToken = la.body.data.accessToken;
    custBToken = lb.body.data.accessToken;
    adminToken = ladm.body.data.accessToken;
  });

  afterAll(async () => {
    await redis.quit().catch(() => {});
    await prisma.$disconnect().catch(() => {});
  });

  it('blocks payment collection when disabled, verifies HMAC/mismatch/receipts in sandbox, enforces lender evidence, and escapes CSV formulas', async () => {
    // 1. Default Safe Flags block payment initiation & webhooks
    const custSafePay = await request(safeApp)
      .get('/api/v1/customer/payments')
      .set('Authorization', `Bearer ${custAToken}`);
    expect(custSafePay.status).toBe(200);
    expect(custSafePay.body.data.paymentCollectionEnabled).toBe(false);
    expect(custSafePay.body.data.noPaymentDueMessage).toContain('No payment due');

    const safeOrderBlocked = await request(safeApp)
      .post('/api/v1/admin/payments/orders')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        applicationId: '00000000-0000-0000-0000-000000000001',
        customerId: custACustomerId,
        category: 'LENDER_STAMP_DUTY',
        amountPaise: 50000,
        providerAccountRefMasked: 'HDFC****8812',
        idempotencyKey: `safe-block-${Date.now()}`,
      });
    expect(safeOrderBlocked.status).toBe(403);

    // 2. Create, step-save & submit customer application without fee
    const draftRes = await request(sandboxApp)
      .post('/api/v1/customer/applications')
      .set('Authorization', `Bearer ${custAToken}`)
      .send({ productSlug: 'msme-loan', requestedAmountRupees: 500000, requestedTenureMonths: 36 });
    expect(draftRes.status).toBe(201);
    let appObj = draftRes.body.data.application;

    const stepsToSave: Array<[string, Record<string, unknown>]> = [
      ['loan_request', { purpose: 'Machinery', applicantType: 'BUSINESS', requestedAmountRupees: 500000, requestedTenureMonths: 36 }],
      ['personal_contact', { fullName: 'M6 Borrower A', ageConfirmed: true }],
      ['address_geography', { stateCode: 'GJ', district: 'Ahmedabad', pincode: '380008' }],
      ['employment_financial', { employmentCategory: 'Business Owner', monthlyIncomeBand: '50000_100000', udyamNumber: 'UDYAM-GJ-01-0000001' }],
    ];
    for (const [stepKey, payload] of stepsToSave) {
      const sRes = await request(sandboxApp)
        .patch(`/api/v1/customer/applications/${appObj.id}/steps/${stepKey}`)
        .set('Authorization', `Bearer ${custAToken}`)
        .send({ expectedVersion: appObj.version, isComplete: true, payload });
      expect(sRes.status).toBe(200);
      appObj = sRes.body.data.application;
    }

    const subRes = await request(sandboxApp)
      .post(`/api/v1/customer/applications/${appObj.id}/submit`)
      .set('Authorization', `Bearer ${custAToken}`)
      .send({ expectedVersion: appObj.version, consentAccepted: true, marketingOptIn: false });
    expect(subRes.status).toBe(200);
    appObj = subRes.body.data.application;

    // 3. Lender Outcome Guard: rejects recording lender outcome directly on SUBMITTED
    const earlyOutcome = await request(sandboxApp)
      .post(`/api/v1/admin/applications/${appObj.id}/lender-outcomes`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ outcome: 'APPROVED', evidenceReference: 'PREMATURE-REF-1' });
    expect(earlyOutcome.status).toBe(422);

    // Move through valid transitions -> INTAKE_REVIEW -> READY_FOR_AUTHORIZED_LENDER -> lender-handoff -> APPROVED
    const tr1 = await request(sandboxApp)
      .post(`/api/v1/admin/applications/${appObj.id}/transitions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ toStatus: 'INTAKE_REVIEW', reason: 'Intake verified', expectedVersion: appObj.version });
    expect(tr1.status).toBe(200);

    const tr2 = await request(sandboxApp)
      .post(`/api/v1/admin/applications/${appObj.id}/transitions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ toStatus: 'READY_FOR_AUTHORIZED_LENDER', reason: 'Complete', expectedVersion: tr1.body.data.application.version });
    expect(tr2.status).toBe(200);

    const handoff = await request(sandboxApp)
      .post(`/api/v1/admin/applications/${appObj.id}/lender-handoff`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ lenderCode: 'REG_BANK_SANDBOX', lenderName: 'Regulated Sandbox Bank' });
    expect(handoff.status).toBe(201);

    const outcomeRes = await request(sandboxApp)
      .post(`/api/v1/admin/applications/${appObj.id}/lender-outcomes`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        outcome: 'APPROVED',
        evidenceReference: 'SBX-SANC-2026-0042',
        sanctionAmountPaise: 45000000,
        remarksSafe: 'Sanction confirmed by Regulated Sandbox Bank.',
      });
    expect(outcomeRes.status).toBe(201);
    expect(outcomeRes.body.data.lenderOutcome.outcome).toBe('APPROVED');

    // 4. Payment Sandbox: Webhook signature rejection, amount mismatch reconciliation, operator FAILED->SUCCESS block, valid receipt & IDOR
    const signer = SandboxPaymentGatewayAdapter(webhookSecret, 'sandbox');
    const ord1Res = await request(sandboxApp)
      .post('/api/v1/admin/payments/orders')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        applicationId: appObj.id,
        customerId: custACustomerId,
        category: 'LENDER_STAMP_DUTY',
        amountPaise: 50000,
        providerAccountRefMasked: 'BANK****4411',
        idempotencyKey: `ord1-${Date.now()}`,
      });
    expect(ord1Res.status).toBe(201);
    const ord1 = ord1Res.body.data.payment;

    // Bad HMAC rejected
    const badSigRes = await request(sandboxApp)
      .post('/api/v1/webhooks/payments/sandbox')
      .set('x-payment-signature', 'deadbeef')
      .send({
        eventId: `evt-bad-${Date.now()}`,
        orderId: ord1.providerOrderId,
        transactionId: `txn-bad-${Date.now()}`,
        amountPaise: 50000,
        currency: 'INR',
        status: 'SUCCESS_VERIFIED',
      });
    expect(badSigRes.status).toBe(403);

    // Mismatched amount webhook -> flags RECONCILIATION_REQUIRED (no receipt!)
    const mismatchBody = {
      eventId: `evt-mismatch-${Date.now()}`,
      orderId: ord1.providerOrderId,
      transactionId: `txn-mismatch-${Date.now()}`,
      amountPaise: 10000,
      currency: 'INR',
      status: 'SUCCESS_VERIFIED',
    };
    const mismatchSig = signer.signSandboxPayload(JSON.stringify(mismatchBody));
    const mismatchRes = await request(sandboxApp)
      .post('/api/v1/webhooks/payments/sandbox')
      .set('x-payment-signature', mismatchSig)
      .send(mismatchBody);
    expect(mismatchRes.status).toBe(200);
    expect(mismatchRes.body.data.status).toBe('RECONCILIATION_REQUIRED');
    expect(mismatchRes.body.data.receiptNumber).toBeUndefined();

    // Admin resolves RECONCILIATION_REQUIRED -> FAILED, then confirms operator cannot flip FAILED -> SUCCESS_VERIFIED
    const recToFail = await request(sandboxApp)
      .post(`/api/v1/admin/payments/${ord1.id}/reconcile`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ targetStatus: 'FAILED', reason: 'Short settlement confirmed', evidenceReference: 'SETTLE-99' });
    expect(recToFail.status).toBe(200);

    const flipBlocked = await request(sandboxApp)
      .post(`/api/v1/admin/payments/${ord1.id}/reconcile`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ targetStatus: 'SUCCESS_VERIFIED', reason: 'Manual override attempt', evidenceReference: 'FAKE-1' });
    expect(flipBlocked.status).toBe(403);

    // Fresh order -> Valid signed webhook -> SUCCESS_VERIFIED + Receipt + IDOR check
    const ord2Res = await request(sandboxApp)
      .post('/api/v1/admin/payments/orders')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        applicationId: appObj.id,
        customerId: custACustomerId,
        category: 'LENDER_DIRECT_CHARGES',
        amountPaise: 25000,
        providerAccountRefMasked: 'BANK****4411',
        idempotencyKey: `ord2-${Date.now()}`,
      });
    expect(ord2Res.status).toBe(201);
    const ord2 = ord2Res.body.data.payment;

    const okBody = {
      eventId: `evt-ok-${Date.now()}`,
      orderId: ord2.providerOrderId,
      transactionId: `txn-ok-${Date.now()}`,
      amountPaise: 25000,
      currency: 'INR',
      status: 'SUCCESS_VERIFIED',
      accountRefMasked: 'UPI****9988',
    };
    const okSig = signer.signSandboxPayload(JSON.stringify(okBody));
    const okWebhook = await request(sandboxApp)
      .post('/api/v1/webhooks/payments/sandbox')
      .set('x-payment-signature', okSig)
      .send(okBody);
    expect(okWebhook.status).toBe(200);
    expect(okWebhook.body.data.status).toBe('SUCCESS_VERIFIED');
    expect(okWebhook.body.data.receiptNumber).toMatch(/^UTK-RCP-/);

    const custPay = await request(sandboxApp)
      .get('/api/v1/customer/payments')
      .set('Authorization', `Bearer ${custAToken}`);
    expect(custPay.status).toBe(200);
    const receiptId = custPay.body.data.receipts[0].id as string;

    const custBReceipt = await request(sandboxApp)
      .get(`/api/v1/customer/receipts/${receiptId}`)
      .set('Authorization', `Bearer ${custBToken}`);
    expect(custBReceipt.status).toBe(403);

    // 5. Admin Dashboard Analytics, CSV Formula-Injection Export Safety & Settings
    const dashRes = await request(sandboxApp)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.kpis.lenderConfirmedApproved).toBeGreaterThanOrEqual(1);
    expect(dashRes.body.data.kpis.verifiedPaymentsCount).toBeGreaterThanOrEqual(1);

    // Insert synthetic lead containing formula payload to verify CSV neutralization
    await request(sandboxApp).post('/api/v1/public/enquiries').send({
      fullName: "=cmd|' /C calc'!A0",
      phone: '9898989898',
      email: 'csvtest@sandbox.test',
      loanType: 'MSME Loan',
      loanAmount: 250000,
      stateCode: 'GJ',
      consentContact: true,
    });

    const expRes = await request(sandboxApp)
      .post('/api/v1/admin/reports/exports')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ exportType: 'LEADS', format: 'CSV' });
    expect(expRes.status).toBe(201);
    expect(expRes.body.data.body).toContain("'=cmd|");
    expect(expRes.body.data.body).not.toMatch(/^=cmd/m);

    const retRes = await request(sandboxApp)
      .post('/api/v1/admin/settings/retention/run')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(retRes.status).toBe(200);
  });
});
