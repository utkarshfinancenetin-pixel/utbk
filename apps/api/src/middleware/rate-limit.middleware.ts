import type { NextFunction, Request, Response } from 'express';
import type { Redis } from 'ioredis';
import { HTTP_HEADERS } from '../constants/index.js';
import { RateLimitError } from '../errors/index.js';

export function createRateLimitMiddleware(
  redis: Redis,
  opts: { keyPrefix: string; max: number; windowSeconds: number }
) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const ip = req.ip || req.socket.remoteAddress || 'unknown';
      const key = `rl:${opts.keyPrefix}:${ip}`;
      const count = await redis.incr(key);
      if (count === 1) {
        await redis.expire(key, opts.windowSeconds);
      }
      if (count > opts.max) {
        const ttl = await redis.ttl(key);
        res.setHeader(HTTP_HEADERS.RETRY_AFTER, String(Math.max(1, ttl)));
        next(RateLimitError());
        return;
      }
      next();
    } catch {
      // Allow traffic if Redis rate-limit counter is transiently unreachable
      next();
    }
  };
}
