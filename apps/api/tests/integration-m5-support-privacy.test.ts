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

describe('Milestone 5: Support Tickets, SLA Escalations, Internal Note Isolation & DPDP Privacy', () => {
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
  let staff1Token: string;
  let staff1ProfileId: string;
  let staff2Token: string;
  let adminToken: string;
  let custAEmail: string;
  let custAMobile: string;

  beforeAll(async () => {
    prisma = createPrismaClient(config.databaseUrl);
    redis = new Redis(config.redisUrl, { maxRetriesPerRequest: null });
    await runMigrations(config.databaseUrl);
    app = createApp({ config, prisma, redis });

    const uow = PrismaUnitOfWork(prisma);
    const identityRepo = PrismaIdentityRepository(prisma);
    const passHash = await hashPassword('M5Pass!2026');
    const ts = Date.now();
    custAEmail = `m5custa.${ts}@sandbox.test`;
    const suffix = String(ts).slice(-8);
    custAMobile = `+9198${suffix}`;
    const custBEmail = `m5custb.${ts}@sandbox.test`;
    const staff1Email = `m5staff1.${ts}@sandbox.test`;
    const staff2Email = `m5staff2.${ts}@sandbox.test`;
    const adminEmail = `m5admin.${ts}@sandbox.test`;

    const s1Secret = generateTotpSecret();
    const s2Secret = generateTotpSecret();
    const admSecret = generateTotpSecret();

    await uow.runInTransaction(async (tx) => {
      await identityRepo.createUser(
        {
          fullName: 'M5 Customer A',
          email: custAEmail,
          mobileE164: custAMobile,
          passwordHash: passHash,
          roles: ['CUSTOMER'],
          createCustomerProfile: true,
        },
        tx
      );
      await identityRepo.createUser(
        { fullName: 'M5 Customer B', email: custBEmail, passwordHash: passHash, roles: ['CUSTOMER'], createCustomerProfile: true },
        tx
      );

      const s1 = await identityRepo.createUser(
        {
          fullName: 'Support Agent 1',
          email: staff1Email,
          passwordHash: passHash,
          roles: ['STAFF'],
          createStaffProfile: { availability: 'AVAILABLE', dailyQuota: 10 },
        },
        tx
      );
      await identityRepo.setMfaSecret(s1.id, encryptSecret(s1Secret, config.auth.mfaEncryptionKey), [sha256Hex(`${s1.id}:R1`)], true, tx);
      staff1ProfileId = s1.staffProfileId!;

      const s2 = await identityRepo.createUser(
        {
          fullName: 'Unassigned Staff 2',
          email: staff2Email,
          passwordHash: passHash,
          roles: ['STAFF'],
          createStaffProfile: { availability: 'AVAILABLE', dailyQuota: 10 },
        },
        tx
      );
      await identityRepo.setMfaSecret(s2.id, encryptSecret(s2Secret, config.auth.mfaEncryptionKey), [sha256Hex(`${s2.id}:R1`)], true, tx);

      const adm = await identityRepo.createUser(
        {
          fullName: 'M5 Admin',
          email: adminEmail,
          passwordHash: passHash,
          roles: ['ADMIN'],
          createStaffProfile: { availability: 'AVAILABLE', dailyQuota: 10 },
        },
        tx
      );
      await identityRepo.setMfaSecret(adm.id, encryptSecret(admSecret, config.auth.mfaEncryptionKey), [sha256Hex(`${adm.id}:R1`)], true, tx);
    });

    const [la, lb, ls1, ls2, ladm] = await Promise.all([
      request(app).post('/api/v1/auth/login').send({ identifier: custAEmail, password: 'M5Pass!2026' }),
      request(app).post('/api/v1/auth/login').send({ identifier: custBEmail, password: 'M5Pass!2026' }),
      request(app).post('/api/v1/auth/login').send({ identifier: staff1Email, password: 'M5Pass!2026', totpCode: generateTotpCode(s1Secret) }),
      request(app).post('/api/v1/auth/login').send({ identifier: staff2Email, password: 'M5Pass!2026', totpCode: generateTotpCode(s2Secret) }),
      request(app).post('/api/v1/auth/login').send({ identifier: adminEmail, password: 'M5Pass!2026', totpCode: generateTotpCode(admSecret) }),
    ]);

    custAToken = la.body.data.accessToken;
    custBToken = lb.body.data.accessToken;
    staff1Token = ls1.body.data.accessToken;
    staff2Token = ls2.body.data.accessToken;
    adminToken = ladm.body.data.accessToken;
  });

  afterAll(async () => {
    await redis.quit().catch(() => {});
    await prisma.$disconnect().catch(() => {});
  });

  it('enforces internal-note isolation, ticket SLA pause/breach, IDOR protection & DPDP privacy workflows', async () => {
    // 1. Public Grievance creation
    const grRes = await request(app).post('/api/v1/public/grievances').send({
      fullName: 'Public Reporter',
      email: 'grievance.reporter@sandbox.test',
      phone: '9876501234',
      category: 'COMPLAINT',
      subject: 'Unable to track older request',
      message: 'Please share status for my submitted enquiry.',
    });
    expect(grRes.status).toBe(201);
    expect(grRes.body.data.ticket.referenceCode).toMatch(/^UTK-TKT-/);

    // 2. Customer A raises ticket
    const createRes = await request(app)
      .post('/api/v1/customer/support/tickets')
      .set('Authorization', `Bearer ${custAToken}`)
      .send({
        category: 'DOCUMENT_GUIDANCE',
        subject: 'Question on MSME checklist',
        message: 'Is Udyam registration certificate sufficient for lender evaluation?',
        priority: 'HIGH',
      });
    expect(createRes.status).toBe(201);
    const ticketId = createRes.body.data.ticket.id as string;

    // 3. Admin assigns ticket to Staff 1
    const assignRes = await request(app)
      .post(`/api/v1/admin/support/tickets/${ticketId}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ assignedStaffId: staff1ProfileId, reason: 'Assign to specialist' });
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.data.ticket.status).toBe('ASSIGNED');

    // 4. IDOR Checks: Customer B & Unassigned Staff 2 denied
    const custBView = await request(app)
      .get(`/api/v1/customer/support/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${custBToken}`);
    expect(custBView.status).toBe(403);

    const staff2View = await request(app)
      .get(`/api/v1/staff/support/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${staff2Token}`);
    expect(staff2View.status).toBe(403);

    // 5. Staff 1 posts an INTERNAL_NOTE and a CUSTOMER_VISIBLE reply (WAITING_FOR_CUSTOMER pauses SLA)
    const secretNote = 'INTERNAL_RISK_MEMO: Escalate if applicant requests cash settlement';
    const noteRes = await request(app)
      .post(`/api/v1/staff/support/tickets/${ticketId}/internal-notes`)
      .set('Authorization', `Bearer ${staff1Token}`)
      .send({ body: secretNote });
    expect(noteRes.status).toBe(201);

    const replyRes = await request(app)
      .post(`/api/v1/staff/support/tickets/${ticketId}/messages`)
      .set('Authorization', `Bearer ${staff1Token}`)
      .send({
        body: 'Yes, an active Udyam certificate can be presented directly to the lending partner.',
        nextStatus: 'WAITING_FOR_CUSTOMER',
      });
    expect(replyRes.status).toBe(201);

    // Verify internal note NEVER triggers NOTIFICATION_REQUESTED in outbox
    const notifCheck = await prisma.outboxEvent.findMany({
      where: { aggregateId: ticketId },
      select: { eventType: true, payload: true },
    });
    expect(
      notifCheck.some(
        (r) => r.eventType === 'notification.requested.v1' && JSON.stringify(r.payload).includes(secretNote)
      )
    ).toBe(false);

    // Verify Customer A sees CUSTOMER_VISIBLE reply and NEVER sees INTERNAL_NOTE
    const custView = await request(app)
      .get(`/api/v1/customer/support/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${custAToken}`);
    expect(custView.status).toBe(200);
    expect(custView.body.data.ticket.status).toBe('WAITING_FOR_CUSTOMER');
    expect(custView.body.data.ticket.slaPausedAt).toBeTruthy();
    expect(JSON.stringify(custView.body)).not.toContain(secretNote);
    expect(
      custView.body.data.ticket.messages.every((m: { messageType: string }) => m.messageType === 'CUSTOMER_VISIBLE')
    ).toBe(true);

    // Staff/Admin view DOES include INTERNAL_NOTE
    const adminView = await request(app)
      .get(`/api/v1/admin/support/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminView.status).toBe(200);
    expect(JSON.stringify(adminView.body)).toContain(secretNote);

    // 6. Customer replies -> resumes SLA (IN_PROGRESS), Admin resolves, Customer reopens
    const custReply = await request(app)
      .post(`/api/v1/customer/support/tickets/${ticketId}/messages`)
      .set('Authorization', `Bearer ${custAToken}`)
      .send({ body: 'Thank you! One follow-up question regarding turnover threshold.' });
    expect(custReply.status).toBe(201);

    const resolveRes = await request(app)
      .post(`/api/v1/admin/support/tickets/${ticketId}/transitions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ toStatus: 'RESOLVED', reason: 'Answered applicant query cleanly' });
    expect(resolveRes.status).toBe(200);

    const reopenRes = await request(app)
      .post(`/api/v1/customer/support/tickets/${ticketId}/reopen`)
      .set('Authorization', `Bearer ${custAToken}`)
      .send({ reason: 'Need clarification on turnover slab' });
    expect(reopenRes.status).toBe(200);
    expect(reopenRes.body.data.ticket.status).toBe('REOPENED');

    // Backdate SLA due date cleanly in test DB and verify sweep marks sla_breached = true
    await prisma.supportTicket.update({
      where: { id: ticketId },
      data: { slaDueAt: new Date(Date.now() - 2 * 60 * 60 * 1000) },
    });
    const sweepRes = await request(app)
      .post('/api/v1/admin/support/sla-sweep')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(sweepRes.status).toBe(200);
    expect(sweepRes.body.data.breachedCount).toBeGreaterThanOrEqual(1);

    const afterSweep = await request(app)
      .get(`/api/v1/admin/support/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(afterSweep.body.data.ticket.slaBreached).toBe(true);

    // 7. DPDP Consents, Language Preference, Marketing Opt-Out & Privacy Requests
    const prefRes = await request(app)
      .patch('/api/v1/customer/preferences')
      .set('Authorization', `Bearer ${custAToken}`)
      .send({ preferredLanguage: 'hi', marketingOptIn: true });
    expect(prefRes.status).toBe(200);
    expect(prefRes.body.data.preferredLanguage).toBe('hi');

    const revokeRes = await request(app)
      .post('/api/v1/customer/consents/MARKETING_UPDATES/revoke')
      .set('Authorization', `Bearer ${custAToken}`)
      .send({ reason: 'Do not send promotional SMS/email' });
    expect(revokeRes.status).toBe(200);

    const consentsAfter = await request(app)
      .get('/api/v1/customer/consents')
      .set('Authorization', `Bearer ${custAToken}`);
    expect(consentsAfter.status).toBe(200);
    expect(consentsAfter.body.data.marketingOptIn).toBe(false);

    const privCreate = await request(app)
      .post('/api/v1/customer/privacy-requests')
      .set('Authorization', `Bearer ${custAToken}`)
      .send({ requestType: 'ACCESS', details: 'Requesting DPDP copy of my processed application fields.' });
    expect(privCreate.status).toBe(201);
    const privId = privCreate.body.data.privacyRequest.id as string;

    const privProcess = await request(app)
      .patch(`/api/v1/admin/privacy-requests/${privId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'COMPLETED', resolutionNote: 'Export link shared securely in portal inbox.' });
    expect(privProcess.status).toBe(200);
    expect(privProcess.body.data.privacyRequest.status).toBe('COMPLETED');

    const commsRes = await request(app)
      .get('/api/v1/admin/settings/communications')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(commsRes.status).toBe(200);
    expect(commsRes.body.data.templates.length).toBeGreaterThanOrEqual(5);
  });
});
