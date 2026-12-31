import type { Request, Response } from 'express';
import type { ServerConfig } from '@utkarsh/config';
import { HTTP_STATUS } from '../constants/index.js';
import { asyncHandler } from '../errors/index.js';
import { sendSuccess } from '../middleware/index.js';
import { buildOpenApiSpec } from '../routes/v1/openapi.js';
import type { HealthService } from '../services/index.js';

export type HealthController = ReturnType<typeof HealthController>;

export function HealthController(
  config: ServerConfig,
  healthService: HealthService
) {
  return {
    live: (_req: Request, res: Response): void => {
    sendSuccess(_req, res, healthService.getLivenessStatus(), HTTP_STATUS.OK);
  },

    ready: asyncHandler(async (req, res) => {
    const readiness = await healthService.getReadinessStatus();
    res.status(readiness.statusCode).json({
      success: readiness.ready,
      data: { status: readiness.status, checks: readiness.checks },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),

    openApi: (_req: Request, res: Response): void => {
    res.status(HTTP_STATUS.OK).json(buildOpenApiSpec(config));
  },
  };
}
