import express, { type Router } from 'express';
import type { Redis } from 'ioredis';
import { API_RATE_LIMITS } from '../../constants/index.js';
import type { PublicController } from '../../controllers/index.js';
import {
  createRateLimitMiddleware,
  validateRequest,
} from '../../middleware/index.js';
import {
  publicEnquirySchema,
  publicGrievanceSchema,
} from '../../schemas/index.js';

export function createPublicRouter(
  redis: Redis,
  controller: PublicController
): Router {
  const router = express.Router();

  const enquiryLimit = createRateLimitMiddleware(
    redis,
    API_RATE_LIMITS.PUBLIC_ENQUIRY
  );
  const grievanceLimit = createRateLimitMiddleware(
    redis,
    API_RATE_LIMITS.PUBLIC_GRIEVANCE
  );

  router.post(
    '/public/enquiries',
    enquiryLimit,
    validateRequest(publicEnquirySchema),
    controller.createEnquiry
  );

  router.post(
    '/public/grievances',
    grievanceLimit,
    validateRequest(publicGrievanceSchema),
    controller.createGrievance
  );

  return router;
}
