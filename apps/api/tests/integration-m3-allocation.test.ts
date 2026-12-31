import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Redis } from 'ioredis';
import { getLocalBusinessDate, validateServerConfig } from '@utkarsh/config';
import {
  PrismaAllocationRepository,
  PrismaAuditRepository,
  PrismaIdentityRepository,
  PrismaLeadsRepository,
  PrismaOutboxRepository,
  PrismaUnitOfWork,
  createPrismaClient,
  runMigrations,
  type PrismaClient,
} from '@utkarsh/db';
import {
  AllocationService,
  LeadsService,
  encryptSecret,
  generateTotpCode,
  generateTotpSecret,
  hashPassword,
  sha256Hex,
} from '@utkarsh/domain';
import { buildSyntheticLeadBatch, buildSyntheticStaff } from '@utkarsh/testing';
import { createApp } from '../src/app.js';

describe('Milestone 3: Atomic Allocation Engine, 40-Lead Concurrency & Staff Ops', () => {
  const config = validateServerConfig({
    NODE_ENV: 'test',
    DATABASE_URL:
      process.env.TEST_DATABASE_URL ||
      'postgresql://utkarsh:utkarsh_dev_pw@localhost:55432/utkarsh_finance_test',
    REDIS_URL: process.env.REDIS_URL || 'redis://localhost:56379',
  });

  let prisma: PrismaClient;
  let redis: Redis;
  let app: ReturnType<typeof createApp>;
  let adminToken: string;
  let staffIds: Record<string, string> = {};
  let staffUsers: Record<string, { email: string; totpSecret: string }> = {};

  beforeAll(async () => {
    prisma = createPrismaClient(config.databaseUrl);
    redis = new Redis(config.redisUrl, { maxRetriesPerRequest: null });
    await runMigrations(config.databaseUrl);

    // Clean state in dedicated test DB for deterministic 40-lead scenario
    await prisma.$executeRawUnsafe(`
      TRUNCATE TABLE
        allocation_attempts, lead_assignments, lead_contact_attempts, lead_status_history,
        lead_source_events, consent_records, leads, tasks, task_history,
        daily_staff_capacity, staff_leaves, staff_invitations, staff_profiles,
        sessions, user_roles, verified_contacts, customers, users,
        outbox_events, consumed_events, notification_records, audit_logs
      RESTART IDENTITY CASCADE
    `);
    await prisma.$executeRawUnsafe(`
      INSERT INTO allocation_policies (name, strategy, auto_assign_enabled, skip_unavailable_staff, allow_manual_reassign, default_daily_quota, business_timezone)
      VALUES ('default', 'ROUND_ROBIN', TRUE, TRUE, TRUE, 10, 'Asia/Kolkata')
      ON CONFLICT (name) DO UPDATE SET
        round_robin_cursor_staff_id = NULL,
        auto_assign_enabled = TRUE,
        strategy = 'ROUND_ROBIN'
    `);

    app = createApp({ config, prisma, redis });

    const uow = PrismaUnitOfWork(prisma);
    const identityRepo = PrismaIdentityRepository(prisma);
    const auditRepo = PrismaAuditRepository(prisma);
    const passHash = await hashPassword('TestPass!2026');

    const adminEmail = 'alloc.admin@sandbox.utkarshfinance.test';
    const adminSecret = generateTotpSecret();

    await uow.runInTransaction(async (tx) => {
      const admin = await identityRepo.createUser(
        {
          fullName: 'Allocation Admin',
          email: adminEmail,
          passwordHash: passHash,
          roles: ['ADMIN'],
          createStaffProfile: { availability: 'OFFLINE', dailyQuota: 0 },
        },
        tx
      );
      await identityRepo.setMfaSecret(
        admin.id,
        encryptSecret(adminSecret, config.auth.mfaEncryptionKey),
        [sha256Hex(`${admin.id}:REC1`)],
        true,
        tx
      );

      for (const st of buildSyntheticStaff(4)) {
        const totp = generateTotpSecret();
        const u = await identityRepo.createUser(
          {
            fullName: st.fullName,
            email: st.email,
            mobileE164: st.mobile,
            passwordHash: passHash,
            roles: ['STAFF'],
            createStaffProfile: {
              availability: st.availability,
              dailyQuota: st.dailyQuota,
              regionScopes: st.regionScopes,
              productScopes: st.productScopes,
            },
          },
          tx
        );
        await identityRepo.setMfaSecret(
          u.id,
          encryptSecret(totp, config.auth.mfaEncryptionKey),
          [sha256Hex(`${u.id}:REC1`)],
          true,
          tx
        );
        staffIds[st.key] = u.staffProfileId!;
        staffUsers[st.key] = { email: st.email, totpSecret: totp };
      }

      await auditRepo.record(
        {
          actorUserId: admin.id,
          actorRoles: ['ADMIN'],
          action: 'test.m3.setup',
          entityType: 'System',
          outcome: 'SUCCESS',
        },
        tx
      );
    });

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: adminEmail, password: 'TestPass!2026', totpCode: generateTotpCode(adminSecret) });
    expect(loginRes.status).toBe(200);
    adminToken = loginRes.body.data.accessToken;
  });

  afterAll(async () => {
    await redis.quit().catch(() => {});
    await prisma.$disconnect().catch(() => {});
  });

  it('allocates 40 leads across 3 available staff (10 each), 0 for leave staff, 10 queued under 2 parallel workers + idempotent rerun', async () => {
    const uow = PrismaUnitOfWork(prisma);
    const leadsRepo = PrismaLeadsRepository(prisma);
    const outboxRepo = PrismaOutboxRepository(prisma);
    const auditRepo = PrismaAuditRepository(prisma);
    const allocRepo = PrismaAllocationRepository(prisma);

    const leadsService = LeadsService(uow, leadsRepo, outboxRepo, auditRepo);
    const allocService1 = AllocationService(uow, allocRepo, outboxRepo, auditRepo);
    const allocService2 = AllocationService(uow, allocRepo, outboxRepo, auditRepo);

    const batch = buildSyntheticLeadBatch(40, 'M3');
    for (const item of batch) {
      await leadsService.createLead({
        fullName: item.fullName,
        phone: item.mobile,
        email: item.email,
        product: item.productSlug,
        requestedAmountRupees: item.requestedAmountPaise / 100,
        stateCode: item.stateCode,
        city: item.cityName,
        source: item.source,
        sourceExternalId: item.externalId,
        consentContact: true,
        requestId: 'm3-40-seed',
        suppressAllocationNotification: true,
      });
    }

    // Two parallel workers racing on the same queue simultaneously
    const [run1, run2] = await Promise.all([
      allocService1.runAutoAllocationBatch({ limit: 40, correlationId: 'worker-run-1' }),
      allocService2.runAutoAllocationBatch({ limit: 40, correlationId: 'worker-run-2' }),
    ]);

    expect(run1.assignedCount + run2.assignedCount).toBe(30);

    // Idempotent rerun must assign 0 additional leads
    const rerun = await allocService1.runAutoAllocationBatch({ limit: 40, correlationId: 'worker-run-3' });
    expect(rerun.assignedCount).toBe(0);

    const today = getLocalBusinessDate(new Date(), 'Asia/Kolkata');
    const capRows = await prisma.dailyStaffCapacity.findMany({
      where: { localBusinessDate: new Date(`${today}T00:00:00.000Z`) },
      select: { staffId: true, assignedCount: true },
    });
    const capMap = Object.fromEntries(capRows.map((r) => [r.staffId, r.assignedCount]));

    expect(capMap[staffIds['staff-a']!]).toBe(10);
    expect(capMap[staffIds['staff-b']!]).toBe(10);
    expect(capMap[staffIds['staff-c']!]).toBe(10);
    expect(capMap[staffIds['staff-d']!] ?? 0).toBe(0);

    const queuedCnt = await prisma.lead.count({ where: { status: 'QUEUED' } });
    expect(queuedCnt).toBe(10);

    const dupActiveRes = await prisma.$queryRaw<Array<{ cnt: string }>>`
      SELECT COUNT(*)::text AS cnt FROM (
        SELECT lead_id FROM lead_assignments WHERE ended_at IS NULL GROUP BY lead_id HAVING COUNT(*) > 1
      ) x
    `;
    expect(Number(dupActiveRes[0]?.cnt)).toBe(0);
  });

  it('enforces staff least-privilege lead isolation, contact dispositions, manual override, and instant deactivation revocation', async () => {
    // Log in as Staff A and Staff B
    const loginA = await request(app).post('/api/v1/auth/login').send({
      identifier: staffUsers['staff-a']!.email,
      password: 'TestPass!2026',
      totpCode: generateTotpCode(staffUsers['staff-a']!.totpSecret),
    });
    const loginB = await request(app).post('/api/v1/auth/login').send({
      identifier: staffUsers['staff-b']!.email,
      password: 'TestPass!2026',
      totpCode: generateTotpCode(staffUsers['staff-b']!.totpSecret),
    });
    const tokenA = loginA.body.data.accessToken as string;
    const tokenB = loginB.body.data.accessToken as string;

    const leadsBRes = await request(app)
      .get('/api/v1/staff/leads')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(leadsBRes.status).toBe(200);
    expect(leadsBRes.body.data.items.length).toBe(10);
    const staffBLeadId = leadsBRes.body.data.items[0].id as string;

    // Staff A MUST NOT view or update Staff B's lead (IDOR protection)
    const crossRead = await request(app)
      .get(`/api/v1/staff/leads/${staffBLeadId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(crossRead.status).toBe(403);

    const crossDisp = await request(app)
      .post(`/api/v1/staff/leads/${staffBLeadId}/contact-attempts`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ disposition: 'REACHED', notes: 'Unauthorized attempt' });
    expect(crossDisp.status).toBe(403);

    // Staff B logs call disposition + follow-up task
    const ownDisp = await request(app)
      .post(`/api/v1/staff/leads/${staffBLeadId}/contact-attempts`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        disposition: 'CALLBACK_REQUESTED',
        notes: 'Requested call tomorrow 11 AM',
        nextFollowUpAt: new Date(Date.now() + 86400_000).toISOString(),
      });
    expect(ownDisp.status).toBe(201);

    // Admin manually assigns one queued lead with quota override
    const queueRes = await request(app)
      .get('/api/v1/admin/allocation/queue')
      .set('Authorization', `Bearer ${adminToken}`);
    const queuedLeadId = queueRes.body.data.queue[0].id as string;

    const noOverrideAssign = await request(app)
      .post(`/api/v1/admin/leads/${queuedLeadId}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        staffId: staffIds['staff-a'],
        reason: 'Manual test without override',
        overrideQuota: false,
      });
    expect(noOverrideAssign.status).toBe(409);

    const overrideAssign = await request(app)
      .post(`/api/v1/admin/leads/${queuedLeadId}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        staffId: staffIds['staff-a'],
        reason: 'Priority callback override',
        overrideQuota: true,
      });
    expect(overrideAssign.status).toBe(200);

    // Deactivate Staff B -> immediately revokes Staff B's active session!
    const deactivateRes = await request(app)
      .post(`/api/v1/admin/staff/${staffIds['staff-b']}/deactivate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'End of assignment test' });
    expect(deactivateRes.status).toBe(200);

    const postDeactivate = await request(app)
      .get('/api/v1/staff/dashboard')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(postDeactivate.status).toBe(401);
  });
});
