import express, { type Router } from 'express';
import type { Redis } from 'ioredis';
import type { ServerConfig } from '@utkarsh/config';
import { API_RATE_LIMITS } from '../../constants/index.js';
import type { AuthController } from '../../controllers/index.js';
import {
  createRateLimitMiddleware,
  requireAuth,
  validateRequest,
} from '../../middleware/index.js';
import {
  acceptInvitationSchema,
  loginSchema,
  recoveryConfirmSchema,
  recoveryRequestSchema,
  refreshSessionSchema,
  registerSchema,
  requestOtpSchema,
  updateMeSchema,
  verifyMfaSchema,
  verifyOtpSchema,
} from '../../schemas/index.js';

export function createAuthRouter(
  config: ServerConfig,
  redis: Redis,
  controller: AuthController
): Router {
  const router = express.Router();

  const authLimit = createRateLimitMiddleware(redis, {
    keyPrefix: API_RATE_LIMITS.AUTH.keyPrefix,
    max:
      config.nodeEnv === 'test'
        ? API_RATE_LIMITS.AUTH.testMax
        : API_RATE_LIMITS.AUTH.prodMax,
    windowSeconds: API_RATE_LIMITS.AUTH.windowSeconds,
  });

  const otpLimit = createRateLimitMiddleware(redis, {
    keyPrefix: API_RATE_LIMITS.OTP.keyPrefix,
    max:
      config.nodeEnv === 'test'
        ? API_RATE_LIMITS.OTP.testMax
        : API_RATE_LIMITS.OTP.prodMax,
    windowSeconds: API_RATE_LIMITS.OTP.windowSeconds,
  });

  router.post(
    '/auth/otp/request',
    otpLimit,
    validateRequest(requestOtpSchema),
    controller.requestOtp
  );
  router.post(
    '/auth/otp/verify',
    authLimit,
    validateRequest(verifyOtpSchema),
    controller.verifyOtp
  );
  router.post(
    '/auth/register',
    authLimit,
    validateRequest(registerSchema),
    controller.register
  );
  router.post(
    '/auth/login',
    authLimit,
    validateRequest(loginSchema),
    controller.login
  );
  router.post('/auth/mfa/setup', requireAuth, controller.setupMfa);
  router.post(
    '/auth/mfa/verify',
    requireAuth,
    validateRequest(verifyMfaSchema),
    controller.verifyMfa
  );
  router.post(
    '/auth/refresh',
    authLimit,
    validateRequest(refreshSessionSchema),
    controller.refresh
  );
  router.post('/auth/logout', requireAuth, controller.logout);
  router.post('/auth/logout-all', requireAuth, controller.logoutAll);
  router.post(
    '/auth/recovery/request',
    otpLimit,
    validateRequest(recoveryRequestSchema),
    controller.requestRecovery
  );
  router.post(
    '/auth/recovery/confirm',
    authLimit,
    validateRequest(recoveryConfirmSchema),
    controller.confirmRecovery
  );
  router.post(
    '/auth/invitations/accept',
    authLimit,
    validateRequest(acceptInvitationSchema),
    controller.acceptInvitation
  );

  router.get('/me', requireAuth, controller.getMe);
  router.patch(
    '/me',
    requireAuth,
    validateRequest(updateMeSchema),
    controller.updateMe
  );
  router.get('/auth/sessions', requireAuth, controller.listSessions);

  return router;
}
