import express from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { Redis } from 'ioredis';
import { errorHandlerMiddleware } from '../src/errors/index.js';
import { createRateLimitMiddleware } from '../src/middleware/index.js';

describe('Redis Atomic Rate Limiter Middleware', () => {
  const redisUrl = process.env.REDIS_URL || 'redis://localhost:56379';
  let redis: Redis;

  beforeAll(() => {
    redis = new Redis(redisUrl, { maxRetriesPerRequest: null });
  });

  afterAll(async () => {
    await redis.quit().catch(() => {});
  });

  it('enforces max requests via Redis INCR and returns 429 with Retry-After header', async () => {
    const prefix = `m7-rl-${Date.now()}`;
    const app = express();
    app.get('/ping', createRateLimitMiddleware(redis, { keyPrefix: prefix, max: 3, windowSeconds: 30 }), (_req, res) => {
      res.status(200).json({ ok: true });
    });
    app.use(errorHandlerMiddleware(false));

    for (let i = 0; i < 3; i += 1) {
      const res = await request(app).get('/ping');
      expect(res.status).toBe(200);
    }

    const blocked = await request(app).get('/ping');
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThanOrEqual(1);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
  });
});
