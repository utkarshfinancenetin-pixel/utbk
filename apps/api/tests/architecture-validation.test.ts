import { describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import { validateServerConfig } from '@utkarsh/config';
import { Prisma } from '@utkarsh/db';
import {
  BadRequestError,
  ConflictError,
  ERROR_CODES,
  ForbiddenError,
  HTTP_STATUS,
  NotFoundError,
  RateLimitError,
  UnauthenticatedError,
  errorHandlerMiddleware,
  mapPrismaError,
  notFoundMiddleware,
} from '../src/errors/index.js';
import { requestIdMiddleware } from '../src/middleware/index.js';
import { createApp } from '../src/app.js';

describe('API Layering, Zod Validation, Centralized Errors & Prisma Error Mapping', () => {
  const config = validateServerConfig({ NODE_ENV: 'test' });
  const fakeRedis = {
    ping: async () => 'PONG',
    incr: async () => 1,
    expire: async () => 1,
    ttl: async () => 60,
  } as never;

  it('maps Prisma known errors cleanly into centralized HTTP AppErrors', () => {
    const uniqueErr = new Prisma.PrismaClientKnownRequestError('Unique failed', {
      code: 'P2002',
      clientVersion: '6.19.3',
      meta: { target: ['email'] },
    });
    const mappedUnique = mapPrismaError(uniqueErr);
    expect(mappedUnique).toBeInstanceOf(ConflictError);
    expect(mappedUnique?.statusCode).toBe(HTTP_STATUS.CONFLICT);
    expect(mappedUnique?.code).toBe(ERROR_CODES.CONFLICT);

    const notFoundErr = new Prisma.PrismaClientKnownRequestError('Not found', {
      code: 'P2025',
      clientVersion: '6.19.3',
    });
    const mappedNotFound = mapPrismaError(notFoundErr);
    expect(mappedNotFound).toBeInstanceOf(NotFoundError);
    expect(mappedNotFound?.statusCode).toBe(HTTP_STATUS.NOT_FOUND);

    const fkErr = new Prisma.PrismaClientKnownRequestError('FK failed', {
      code: 'P2003',
      clientVersion: '6.19.3',
    });
    const mappedFk = mapPrismaError(fkErr);
    expect(mappedFk).toBeInstanceOf(BadRequestError);
    expect(mappedFk?.statusCode).toBe(HTTP_STATUS.BAD_REQUEST);

    const validationErr = new Prisma.PrismaClientValidationError('Bad query', {
      clientVersion: '6.19.3',
    });
    const mappedValidation = mapPrismaError(validationErr);
    expect(mappedValidation).toBeInstanceOf(BadRequestError);
    expect(mappedValidation?.statusCode).toBe(HTTP_STATUS.BAD_REQUEST);
  });

  it('central error middleware handles thrown AppErrors, Prisma errors, JSON errors & 404 consistently', async () => {
    const testApp = express();
    testApp.use(requestIdMiddleware);
    testApp.use(express.json());
    testApp.get('/unauth', () => {
      throw UnauthenticatedError();
    });
    testApp.get('/forbidden', () => {
      throw ForbiddenError('Denied');
    });
    testApp.get('/rate', () => {
      throw RateLimitError();
    });
    testApp.get('/prisma-conflict', () => {
      throw new Prisma.PrismaClientKnownRequestError('Dup', {
        code: 'P2002',
        clientVersion: '6.19.3',
        meta: { target: ['reference_code'] },
      });
    });
    testApp.post('/echo', (req, res) => res.json({ ok: true, body: req.body }));
    testApp.use(notFoundMiddleware);
    testApp.use(errorHandlerMiddleware(false));

    const r1 = await request(testApp).get('/unauth');
    expect(r1.status).toBe(401);
    expect(r1.body.success).toBe(false);
    expect(r1.body.error.code).toBe('UNAUTHENTICATED');

    const r2 = await request(testApp).get('/forbidden');
    expect(r2.status).toBe(403);
    expect(r2.body.error.code).toBe('FORBIDDEN');

    const r3 = await request(testApp).get('/rate');
    expect(r3.status).toBe(429);
    expect(r3.body.error.code).toBe('RATE_LIMITED');

    const r4 = await request(testApp).get('/prisma-conflict');
    expect(r4.status).toBe(409);
    expect(r4.body.error.code).toBe('CONFLICT');

    const r5 = await request(testApp).get('/does-not-exist');
    expect(r5.status).toBe(404);
    expect(r5.body.error.code).toBe('ROUTE_NOT_FOUND');

    const r6 = await request(testApp)
      .post('/echo')
      .set('Content-Type', 'application/json')
      .send('{"broken":');
    expect(r6.status).toBe(400);
    expect(r6.body.error.code).toBe('INVALID_JSON');
  });

  it('rejects malformed body/query/params via Zod validation middleware and delegates valid enquiry through controller -> service -> mocked Prisma tx', async () => {
    const fakeCreatedLeadRow = {
      id: '11111111-1111-4111-8111-111111111111',
      referenceCode: 'UTK-LEAD-2026-000001',
      fullName: 'Aarav Sharma',
      phoneE164: '+919876543210',
      email: null,
      productSlug: 'personal-loan',
      requestedAmountPaise: 50000000n,
      stateCode: 'MH',
      cityName: 'Mumbai',
      languagePreference: 'en',
      source: 'WEBSITE',
      sourceExternalId: null,
      campaignId: null,
      adsetId: null,
      adId: null,
      formId: null,
      utmParams: {},
      consentMarketing: false,
      consentOptOut: false,
      consentEvidence: {},
      status: 'QUEUED',
      customerId: null,
      duplicateOfLeadId: null,
      nextFollowUpAt: null,
      lastContactedAt: null,
      closedReason: null,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
      version: 1,
      assignments: [],
    };

    const mockTx = {
      lead: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue(fakeCreatedLeadRow),
        findUnique: vi.fn().mockResolvedValue(fakeCreatedLeadRow),
      },
      leadStatusHistory: { create: vi.fn().mockResolvedValue({}) },
      leadSourceEvent: { createMany: vi.fn().mockResolvedValue({ count: 1 }) },
      consentVersion: { findFirst: vi.fn().mockResolvedValue(null) },
      consentRecord: { create: vi.fn().mockResolvedValue({}) },
      outboxEvent: { create: vi.fn().mockResolvedValue({}) },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
      $queryRaw: vi.fn().mockResolvedValue([{ ref: 'UTK-LEAD-2026-000001' }]),
    };

    const mockPrisma = {
      $transaction: async <T>(fn: (tx: typeof mockTx) => Promise<T>) => fn(mockTx),
      $queryRaw: async () => [{ '?column?': 1 }],
      locationPincode: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    } as never;

    const app = createApp({ config, prisma: mockPrisma, redis: fakeRedis });

    // 1. Zod validation failure on /public/enquiries
    const invalidRes = await request(app).post('/api/v1/public/enquiries').send({
      fullName: 'A',
      phone: '123',
      consentContact: false,
    });
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.success).toBe(false);
    expect(invalidRes.body.error.code).toBe('BAD_INPUT');
    expect(Array.isArray(invalidRes.body.error.fieldErrors)).toBe(true);
    expect(invalidRes.body.error.fieldErrors.length).toBeGreaterThanOrEqual(2);

    // 2. Valid request flows cleanly through Route -> Zod -> Controller -> Domain Service -> Mocked Prisma Repo
    const validRes = await request(app).post('/api/v1/public/enquiries').send({
      fullName: 'Aarav Sharma',
      phone: '9876543210',
      loanType: 'Personal Loan',
      loanAmount: 500000,
      stateCode: 'MH',
      city: 'Mumbai',
      consentContact: true,
    });
    expect(validRes.status).toBe(201);
    expect(validRes.body.success).toBe(true);
    expect(validRes.body.data.referenceCode).toBe('UTK-LEAD-2026-000001');
    expect(validRes.body.data.status).toBe('QUEUED');
    expect(mockTx.lead.create).toHaveBeenCalledTimes(1);
    expect(mockTx.leadStatusHistory.create).toHaveBeenCalledTimes(1);
    expect(mockTx.outboxEvent.create).toHaveBeenCalledTimes(1);

    // 3. Unauthenticated request to UUID-validated protected route requires auth first or validates auth cleanly
    const authRes = await request(app).get('/api/v1/me');
    expect(authRes.status).toBe(401);
    expect(authRes.body.error.code).toBe('UNAUTHENTICATED');

    // 4. Invalid UUID param on public catalog location route fails Zod params validation with 400
    const badUuidRes = await request(app).get('/api/v1/locations/districts/not-a-uuid/cities');
    expect(badUuidRes.status).toBe(400);
    expect(badUuidRes.body.error.code).toBe('BAD_INPUT');
    expect(badUuidRes.body.error.fieldErrors[0]?.field).toBe('id');
  });
});
