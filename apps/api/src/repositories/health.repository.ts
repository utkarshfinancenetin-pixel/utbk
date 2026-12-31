import type { Redis } from 'ioredis';
import { checkDbHealth, type PrismaClient } from '@utkarsh/db';

export interface DependencyCheckResult {
  ok: boolean;
  latencyMs?: number;
  error?: string;
}

export type HealthRepository = ReturnType<typeof HealthRepository>;

export function HealthRepository(
  prisma: PrismaClient,
  redis: Redis
) {
  return {
    async checkDatabase(): Promise<DependencyCheckResult> {
    try {
      return await checkDbHealth(prisma);
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'unavailable',
      };
    }
  },

    async checkRedis(): Promise<DependencyCheckResult> {
    try {
      const start = Date.now();
      const pong = await redis.ping();
      return { ok: pong === 'PONG', latencyMs: Date.now() - start };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'unavailable',
      };
    }
  },
  };
}
