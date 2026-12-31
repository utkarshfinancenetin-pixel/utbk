import express, { type Router } from 'express';
import { PERMISSIONS } from '@utkarsh/contracts';
import type { AdminApplicationsController } from '../../controllers/index.js';
import { requirePermission, validateRequest } from '../../middleware/index.js';
import {
  addApplicationReviewNoteSchema,
  createInformationRequestSchema,
  lenderHandoffSchema,
  listAdminApplicationsSchema,
  listAdminDocumentsSchema,
  operationalApplicationIdParamSchema,
  reviewDocumentSchema,
  staffCreateInformationRequestSchema,
  transitionApplicationSchema,
} from '../../schemas/index.js';

export function createAdminApplicationsRouter(
  controller: AdminApplicationsController
): Router {
  const router = express.Router();

  router.get(
    '/staff/applications/:id',
    requirePermission(PERMISSIONS.APPLICATION_READ_ASSIGNED),
    validateRequest(operationalApplicationIdParamSchema),
    controller.getOperationalDetail
  );

  router.post(
    '/staff/applications/:id/information-requests',
    requirePermission(PERMISSIONS.APPLICATION_INFO_REQUEST),
    validateRequest(staffCreateInformationRequestSchema),
    controller.requestInformation
  );

  router.get(
    '/admin/applications',
    requirePermission(PERMISSIONS.APPLICATION_READ_ALL),
    validateRequest(listAdminApplicationsSchema),
    controller.listApplications
  );

  router.get(
    '/admin/applications/:id',
    requirePermission(PERMISSIONS.APPLICATION_READ_ALL),
    validateRequest(operationalApplicationIdParamSchema),
    controller.getOperationalDetail
  );

  router.post(
    '/admin/applications/:id/reviews',
    requirePermission(PERMISSIONS.APPLICATION_REVIEW),
    validateRequest(addApplicationReviewNoteSchema),
    controller.addReviewNote
  );

  router.post(
    '/admin/applications/:id/transitions',
    requirePermission(PERMISSIONS.APPLICATION_TRANSITION),
    validateRequest(transitionApplicationSchema),
    controller.transitionStatus
  );

  router.post(
    '/admin/applications/:id/information-requests',
    requirePermission(PERMISSIONS.APPLICATION_INFO_REQUEST),
    validateRequest(createInformationRequestSchema),
    controller.requestInformation
  );

  router.post(
    '/admin/applications/:id/lender-handoff',
    requirePermission(PERMISSIONS.APPLICATION_LENDER_HANDOFF),
    validateRequest(lenderHandoffSchema),
    controller.initiateLenderHandoff
  );

  router.get(
    '/admin/documents',
    requirePermission(PERMISSIONS.DOCUMENT_REVIEW),
    validateRequest(listAdminDocumentsSchema),
    controller.listDocuments
  );

  router.post(
    '/admin/documents/:id/review',
    requirePermission(PERMISSIONS.DOCUMENT_REVIEW),
    validateRequest(reviewDocumentSchema),
    controller.reviewDocument
  );

  router.get(
    '/admin/documents/:id/download',
    requirePermission(PERMISSIONS.DOCUMENT_REVIEW),
    controller.downloadDocument
  );

  return router;
}
