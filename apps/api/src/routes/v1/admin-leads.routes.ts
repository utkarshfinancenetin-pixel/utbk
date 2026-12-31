import express, { type Router } from 'express';
import { PERMISSIONS } from '@utkarsh/contracts';
import type { AdminLeadsController } from '../../controllers/index.js';
import { requirePermission, validateRequest } from '../../middleware/index.js';
import {
  closeLeadSchema,
  createAdminLeadSchema,
  importLeadsCsvSchema,
  leadIdParamSchema,
  listAdminLeadsSchema,
  listAuditLogsSchema,
} from '../../schemas/index.js';

export function createAdminLeadsRouter(
  controller: AdminLeadsController
): Router {
  const router = express.Router();

  router.get(
    '/admin/leads',
    requirePermission(PERMISSIONS.LEAD_READ_ALL),
    validateRequest(listAdminLeadsSchema),
    controller.listLeads
  );

  router.post(
    '/admin/leads',
    requirePermission(PERMISSIONS.LEAD_CREATE),
    validateRequest(createAdminLeadSchema),
    controller.createLead
  );

  router.get(
    '/admin/leads/:id',
    requirePermission(PERMISSIONS.LEAD_READ_ALL),
    validateRequest(leadIdParamSchema),
    controller.getLeadDetail
  );

  router.post(
    '/admin/leads/imports',
    requirePermission(PERMISSIONS.LEAD_IMPORT),
    validateRequest(importLeadsCsvSchema),
    controller.importLeadsCsv
  );

  router.post(
    '/admin/leads/:id/close',
    requirePermission(PERMISSIONS.LEAD_CLOSE),
    validateRequest(closeLeadSchema),
    controller.closeLead
  );

  router.get(
    '/admin/audit',
    requirePermission(PERMISSIONS.AUDIT_READ),
    validateRequest(listAuditLogsSchema),
    controller.listAuditLogs
  );

  return router;
}
