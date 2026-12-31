import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { validateServerConfig } from '@utkarsh/config';
import { createApp } from '../src/app.js';

describe('API Health & Catalog Endpoints', () => {
  const config = validateServerConfig({ NODE_ENV: 'test' });
  const fakePrisma = {
    $queryRaw: async () => [{ '?column?': 1 }],
    loanProduct: {
      findMany: async () => [
        {
          id: 'p1',
          slug: 'msme-loan',
          title: 'MSME Loan',
          categoryValue: 'MSME Loan',
          shortTag: 'Udyam & Enterprise Finance',
          versions: [
            {
              minAmountPaise: 10000000n,
              maxAmountPaise: 500000000n,
              minTenureMonths: 12,
              maxTenureMonths: 60,
              rateSummary: '11.00% – 21.00% p.a.',
              aprSummary: '12.10% – 23.50% APR',
              processingFeeSummary: '0.50% – 2.50% + 18% GST',
              minCibilLabel: '650+ CIBIL Score',
              formVersions: [{ id: 'fv1', versionNumber: 1 }],
            },
          ],
        },
      ],
    },
  } as never;

  const fakeRedis = {
    ping: async () => 'PONG',
    incr: async () => 1,
    expire: async () => 1,
    ttl: async () => 60,
  } as never;

  const app = createApp({ config, prisma: fakePrisma, redis: fakeRedis });

  it('responds 200 on /api/v1/health/live', async () => {
    const res = await request(app).get('/api/v1/health/live');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.meta.requestId).toBeTruthy();
  });

  it('responds 200 on /api/v1/health/ready when dependencies are healthy', async () => {
    const res = await request(app).get('/api/v1/health/ready');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ready');
    expect(res.body.data.checks.postgres.ok).toBe(true);
    expect(res.body.data.checks.redis.ok).toBe(true);
  });

  it('returns 503 degraded on /api/v1/health/ready when Redis fails', async () => {
    const degradedApp = createApp({
      config,
      prisma: fakePrisma,
      redis: { ping: async () => { throw new Error('redis down'); } } as never,
    });
    const res = await request(degradedApp).get('/api/v1/health/ready');
    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
    expect(res.body.data.status).toBe('degraded');
    expect(res.body.data.checks.redis.ok).toBe(false);
  });

  it('returns OpenAPI spec and catalog products with safe default feature flags', async () => {
    const openApiRes = await request(app).get('/api/v1/openapi.json');
    expect(openApiRes.status).toBe(200);
    expect(openApiRes.body.openapi).toBe('3.1.0');
    expect(openApiRes.body['x-feature-flags'].customerPaymentCollection).toBe(false);

    const catRes = await request(app).get('/api/v1/catalog/products');
    expect(catRes.status).toBe(200);
    expect(catRes.body.data.products.length).toBeGreaterThanOrEqual(1);
    expect(catRes.body.data.products[0].minAmountPaise).toBe(10000000);
  });
});
