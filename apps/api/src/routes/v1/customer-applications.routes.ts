import express, { type Router } from 'express';
import { PERMISSIONS } from '@utkarsh/contracts';
import type { CustomerApplicationsController } from '../../controllers/index.js';
import { requirePermission, validateRequest } from '../../middleware/index.js';
import {
  confirmDocumentUploadSchema,
  createCustomerApplicationSchema,
  createDocumentUploadIntentSchema,
  customerApplicationIdParamSchema,
  customerDocumentIdParamSchema,
  listCustomerApplicationsSchema,
  respondInfoRequestSchema,
  saveApplicationStepSchema,
  saveBankDetailsSchema,
  submitApplicationSchema,
  uploadCustomerDocumentSchema,
  withdrawApplicationSchema,
} from '../../schemas/index.js';

export function createCustomerApplicationsRouter(
  controller: CustomerApplicationsController
): Router {
  const router = express.Router();

  router.get(
    '/customer/dashboard',
    requirePermission(PERMISSIONS.APPLICATION_READ_OWN),
    controller.getDashboard
  );

  router.get(
    '/customer/applications',
    requirePermission(PERMISSIONS.APPLICATION_READ_OWN),
    validateRequest(listCustomerApplicationsSchema),
    controller.listApplications
  );

  router.post(
    '/customer/applications',
    requirePermission(PERMISSIONS.APPLICATION_WRITE_OWN),
    validateRequest(createCustomerApplicationSchema),
    controller.createDraft
  );

  router.get(
    '/customer/applications/:id',
    requirePermission(PERMISSIONS.APPLICATION_READ_OWN),
    validateRequest(customerApplicationIdParamSchema),
    controller.getDetail
  );

  router.patch(
    '/customer/applications/:id/steps/:stepKey',
    requirePermission(PERMISSIONS.APPLICATION_WRITE_OWN),
    validateRequest(saveApplicationStepSchema),
    controller.saveStep
  );

  router.post(
    '/customer/applications/:id/submit',
    requirePermission(PERMISSIONS.APPLICATION_WRITE_OWN),
    validateRequest(submitApplicationSchema),
    controller.submit
  );

  router.post(
    '/customer/applications/:id/withdraw',
    requirePermission(PERMISSIONS.APPLICATION_WRITE_OWN),
    validateRequest(withdrawApplicationSchema),
    controller.withdraw
  );

  router.post(
    '/customer/applications/:id/responses',
    requirePermission(PERMISSIONS.APPLICATION_WRITE_OWN),
    validateRequest(respondInfoRequestSchema),
    controller.respondToInfoRequest
  );

  router.get(
    '/customer/applications/:id/timeline',
    requirePermission(PERMISSIONS.APPLICATION_READ_OWN),
    validateRequest(customerApplicationIdParamSchema),
    controller.getTimeline
  );

  router.get(
    '/customer/applications/:id/document-requirements',
    requirePermission(PERMISSIONS.APPLICATION_READ_OWN),
    validateRequest(customerApplicationIdParamSchema),
    controller.getDocumentRequirements
  );

  router.post(
    '/customer/applications/:id/documents/upload-intent',
    requirePermission(PERMISSIONS.APPLICATION_WRITE_OWN),
    validateRequest(createDocumentUploadIntentSchema),
    controller.createDocumentUploadIntent
  );

  router.post(
    '/customer/applications/:id/documents/:docId/confirm',
    requirePermission(PERMISSIONS.APPLICATION_WRITE_OWN),
    validateRequest(confirmDocumentUploadSchema),
    controller.confirmDocumentUpload
  );

  router.post(
    '/customer/applications/:id/documents/upload',
    requirePermission(PERMISSIONS.APPLICATION_WRITE_OWN),
    validateRequest(uploadCustomerDocumentSchema),
    controller.uploadDocumentDirect
  );

  router.get(
    '/customer/applications/:id/documents/:docId/download',
    requirePermission(PERMISSIONS.APPLICATION_READ_OWN),
    validateRequest(customerDocumentIdParamSchema),
    controller.downloadDocument
  );

  router.post(
    '/customer/applications/:id/bank-details',
    requirePermission(PERMISSIONS.APPLICATION_WRITE_OWN),
    validateRequest(saveBankDetailsSchema),
    controller.saveBankDetails
  );

  return router;
}
