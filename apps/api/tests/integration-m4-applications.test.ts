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
import { createApp } from '../src/app.js';

describe('Milestone 4: Customer Application Journey, Optimistic Locking & Admin Case Review', () => {
  const config = validateServerConfig({
    NODE_ENV: 'test',
    DATABASE_URL: process.env.DATABASE_URL || 'postgresql://utkarsh:utkarsh_dev_pw@localhost:55432/utkarsh_finance',
    REDIS_URL: process.env.REDIS_URL || 'redis://localhost:56379',
  });

  let prisma: PrismaClient;
  let redis: Redis;
  let app: ReturnType<typeof createApp>;
  let custAToken: string;
  let custBToken: string;
  let adminToken: string;

  beforeAll(async () => {
    prisma = createPrismaClient(config.databaseUrl);
    redis = new Redis(config.redisUrl, { maxRetriesPerRequest: null });
    await runMigrations(config.databaseUrl);
    app = createApp({ config, prisma, redis });

    const uow = PrismaUnitOfWork(prisma);
    const identityRepo = PrismaIdentityRepository(prisma);
    const passHash = await hashPassword('CustPass!2026');
    const ts = Date.now();
    const custAEmail = `custa.${ts}@sandbox.test`;
    const custBEmail = `custb.${ts}@sandbox.test`;
    const adminEmail = `m4admin.${ts}@sandbox.test`;
    const adminSecret = generateTotpSecret();

    await uow.runInTransaction(async (tx) => {
      await identityRepo.createUser(
        { fullName: 'Customer A', email: custAEmail, passwordHash: passHash, roles: ['CUSTOMER'], createCustomerProfile: true },
        tx
      );
      await identityRepo.createUser(
        { fullName: 'Customer B', email: custBEmail, passwordHash: passHash, roles: ['CUSTOMER'], createCustomerProfile: true },
        tx
      );
      const adm = await identityRepo.createUser(
        {
          fullName: 'M4 Admin',
          email: adminEmail,
          passwordHash: passHash,
          roles: ['ADMIN'],
          createStaffProfile: { availability: 'AVAILABLE', dailyQuota: 10 },
        },
        tx
      );
      await identityRepo.setMfaSecret(
        adm.id,
        encryptSecret(adminSecret, config.auth.mfaEncryptionKey),
        [sha256Hex(`${adm.id}:R1`)],
        true,
        tx
      );
    });

    const [la, lb, ladm] = await Promise.all([
      request(app).post('/api/v1/auth/login').send({ identifier: custAEmail, password: 'CustPass!2026' }),
      request(app).post('/api/v1/auth/login').send({ identifier: custBEmail, password: 'CustPass!2026' }),
      request(app).post('/api/v1/auth/login').send({ identifier: adminEmail, password: 'CustPass!2026', totpCode: generateTotpCode(adminSecret) }),
    ]);
    custAToken = la.body.data.accessToken;
    custBToken = lb.body.data.accessToken;
    adminToken = ladm.body.data.accessToken;
  });

  afterAll(async () => {
    await redis.quit().catch(() => {});
    await prisma.$disconnect().catch(() => {});
  });

  it('supports cascading locations, step autosave with optimistic locking, zero-fee submit, IDOR denial, feature gates & internal note isolation', async () => {
    // 1. Cascading Locations & Product Form
    const formRes = await request(app).get('/api/v1/catalog/products/msme-loan/form');
    expect(formRes.status).toBe(200);
    expect(formRes.body.data.form.productSlug).toBe('msme-loan');

    const statesRes = await request(app).get('/api/v1/locations/states');
    expect(statesRes.status).toBe(200);
    expect(statesRes.body.data.states.some((s: { code: string }) => s.code === 'GJ')).toBe(true);

    const distRes = await request(app).get('/api/v1/locations/states/GJ/districts');
    expect(distRes.status).toBe(200);
    const distId = distRes.body.data.districts[0].id as string;
    const cityRes = await request(app).get(`/api/v1/locations/districts/${distId}/cities`);
    expect(cityRes.status).toBe(200);

    // 2. Create Application Draft
    const createRes = await request(app)
      .post('/api/v1/customer/applications')
      .set('Authorization', `Bearer ${custAToken}`)
      .send({ productSlug: 'msme-loan', requestedAmountRupees: 500000, requestedTenureMonths: 36 });
    expect(createRes.status).toBe(201);
    const appObj = createRes.body.data.application;
    expect(appObj.referenceCode).toMatch(/^UTK-APP-\d{4}-\d{6}$/);

    // 3. Save steps 1..4 with optimistic locking
    let version = appObj.version as number;
    const stepsToSave: Array<[string, Record<string, unknown>]> = [
      ['loan_request', { purpose: 'Machinery', applicantType: 'BUSINESS', requestedAmountRupees: 500000, requestedTenureMonths: 36 }],
      ['personal_contact', { fullName: 'Customer A', ageConfirmed: true }],
      ['address_geography', { stateCode: 'GJ', districtId: distId, pincode: '380008' }],
      ['employment_financial', { employmentCategory: 'Business Owner', monthlyIncomeBand: '50000_100000', udyamNumber: 'UDYAM-GJ-01-0000001' }],
    ];

    for (const [stepKey, payload] of stepsToSave) {
      const saveRes = await request(app)
        .patch(`/api/v1/customer/applications/${appObj.id}/steps/${stepKey}`)
        .set('Authorization', `Bearer ${custAToken}`)
        .send({ expectedVersion: version, isComplete: true, payload });
      expect(saveRes.status).toBe(200);
      version = saveRes.body.data.application.version;
    }

    // Stale version conflict check -> 409
    const staleRes = await request(app)
      .patch(`/api/v1/customer/applications/${appObj.id}/steps/loan_request`)
      .set('Authorization', `Bearer ${custAToken}`)
      .send({ expectedVersion: 1, isComplete: true, payload: { purpose: 'Stale' } });
    expect(staleRes.status).toBe(409);

    // Unapproved field (raw Aadhaar) rejected -> 400
    const badFieldRes = await request(app)
      .patch(`/api/v1/customer/applications/${appObj.id}/steps/personal_contact`)
      .set('Authorization', `Bearer ${custAToken}`)
      .send({ expectedVersion: version, isComplete: true, payload: { rawAadhaar: '123412341234' } });
    expect(badFieldRes.status).toBe(400);

    // 4. Cross-customer IDOR check -> Customer B gets 403
    const idorRead = await request(app)
      .get(`/api/v1/customer/applications/${appObj.id}`)
      .set('Authorization', `Bearer ${custBToken}`);
    expect(idorRead.status).toBe(403);

    // 5. Feature-gated sensitive upload disabled -> 403
    const docGate = await request(app)
      .post(`/api/v1/customer/applications/${appObj.id}/documents/upload-intent`)
      .set('Authorization', `Bearer ${custAToken}`)
      .send({
        requirementCode: 'KYC_IDENTITY',
        documentCategory: 'IDENTITY',
        originalFileName: 'pan.pdf',
        mimeType: 'application/pdf',
      });
    expect(docGate.status).toBe(403);

    // 6. Submit application without intermediary fee
    const submitRes = await request(app)
      .post(`/api/v1/customer/applications/${appObj.id}/submit`)
      .set('Authorization', `Bearer ${custAToken}`)
      .send({ expectedVersion: version, consentAccepted: true, marketingOptIn: false });
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.application.status).toBe('SUBMITTED');

    // 7. Admin adds INTERNAL_ONLY note and requests information
    const noteRes = await request(app)
      .post(`/api/v1/admin/applications/${appObj.id}/reviews`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ visibility: 'INTERNAL_ONLY', body: 'Secret internal risk observation' });
    expect(noteRes.status).toBe(201);

    const infoReqRes = await request(app)
      .post(`/api/v1/admin/applications/${appObj.id}/information-requests`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ requestType: 'BUSINESS_VINTAGE', messageToCustomer: 'Please confirm your business vintage year.' });
    expect(infoReqRes.status).toBe(201);

    // Customer view MUST NOT contain INTERNAL_ONLY notes
    const custView = await request(app)
      .get(`/api/v1/customer/applications/${appObj.id}`)
      .set('Authorization', `Bearer ${custAToken}`);
    expect(custView.status).toBe(200);
    expect(custView.body.data.application.status).toBe('DOCUMENTS_REQUIRED');
    expect(custView.body.data.application.notes.some((n: { visibility: string }) => n.visibility === 'INTERNAL_ONLY')).toBe(false);

    // Customer responds -> moves back to INTAKE_REVIEW
    const reqId = custView.body.data.application.requests[0].id as string;
    const respRes = await request(app)
      .post(`/api/v1/customer/applications/${appObj.id}/responses`)
      .set('Authorization', `Bearer ${custAToken}`)
      .send({ infoRequestId: reqId, responseText: 'Established in 2021 in Ahmedabad.' });
    expect(respRes.status).toBe(200);

    // Admin cannot fabricate lender outcome via generic transition -> 403
    const fakeLenderTrans = await request(app)
      .post(`/api/v1/admin/applications/${appObj.id}/transitions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ toStatus: 'LENDER_CONFIRMED_APPROVED', reason: 'Attempted bypass' });
    expect(fakeLenderTrans.status).toBe(403);

    // Admin lender-handoff blocked when FEATURE_LENDER_HANDOFF=false -> 403
    const handoffBlocked = await request(app)
      .post(`/api/v1/admin/applications/${appObj.id}/lender-handoff`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ lenderCode: 'PARTNER_1', lenderName: 'Sample Regulated Lender' });
    expect(handoffBlocked.status).toBe(403);
  });
});
