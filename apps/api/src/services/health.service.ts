import type { ServerConfig } from '@utkarsh/config';
import { API_CONSTANTS, HTTP_STATUS } from '../constants/index.js';
import type { DependencyCheckResult, HealthRepository } from '../repositories/health.repository.js';

export type HealthService = ReturnType<typeof HealthService>;

export function HealthService(
  config: ServerConfig,
  healthRepo: HealthRepository
) {
  return {
    getLivenessStatus() {
    return {
      status: 'ok',
      service: API_CONSTANTS.SERVICE_NAME,
      uptimeSeconds: Math.round(process.uptime()),
      timezone: config.appTimezone,
    };
  },

    async getReadinessStatus(): Promise<{
    ready: boolean;
    statusCode: number;
    status: 'ready' | 'degraded';
    checks: Record<string, DependencyCheckResult>;
  }> {
    const [postgres, redis] = await Promise.all([
      healthRepo.checkDatabase(),
      healthRepo.checkRedis(),
    ]);
    const ready = Boolean(postgres.ok && redis.ok);
    return {
      ready,
      statusCode: ready ? HTTP_STATUS.OK : HTTP_STATUS.SERVICE_UNAVAILABLE,
      status: ready ? 'ready' : 'degraded',
      checks: { postgres, redis },
    };
  },
  };
}
