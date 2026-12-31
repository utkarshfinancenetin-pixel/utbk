import express, { type Router } from 'express';
import { PERMISSIONS } from '@utkarsh/contracts';
import type { AdminStaffAllocationController } from '../../controllers/index.js';
import { requirePermission, validateRequest } from '../../middleware/index.js';
import {
  assignLeadSchema,
  createRoleSchema,
  deactivateStaffSchema,
  inviteStaffSchema,
  listAdminTasksSchema,
  listStaffSchema,
  previewAllocationSchema,
  runAllocationBatchSchema,
  staffIdParamSchema,
  updateAllocationPolicySchema,
  updateRoleSchema,
  updateStaffAvailabilitySchema,
  updateStaffSchema,
} from '../../schemas/index.js';

export function createAdminStaffAllocationRouter(
  controller: AdminStaffAllocationController
): Router {
  const router = express.Router();

  router.get(
    '/admin/staff',
    requirePermission(PERMISSIONS.STAFF_READ),
    validateRequest(listStaffSchema),
    controller.listStaff
  );

  router.post(
    '/admin/staff/invitations',
    requirePermission(PERMISSIONS.STAFF_MANAGE),
    validateRequest(inviteStaffSchema),
    controller.inviteStaff
  );

  router.get(
    '/admin/staff/:id',
    requirePermission(PERMISSIONS.STAFF_READ),
    validateRequest(staffIdParamSchema),
    controller.getStaffById
  );

  router.patch(
    '/admin/staff/:id',
    requirePermission(PERMISSIONS.STAFF_MANAGE),
    validateRequest(updateStaffSchema),
    controller.updateStaff
  );

  router.post(
    '/admin/staff/:id/availability',
    requirePermission(PERMISSIONS.STAFF_MANAGE),
    validateRequest(updateStaffAvailabilitySchema),
    controller.updateStaffAvailability
  );

  router.post(
    '/admin/staff/:id/deactivate',
    requirePermission(PERMISSIONS.STAFF_MANAGE),
    validateRequest(deactivateStaffSchema),
    controller.deactivateStaff
  );

  router.get(
    '/admin/roles',
    requirePermission(PERMISSIONS.STAFF_READ),
    controller.listRoles
  );

  router.post(
    '/admin/roles',
    requirePermission(PERMISSIONS.ROLE_MANAGE),
    validateRequest(createRoleSchema),
    controller.createRole
  );

  router.patch(
    '/admin/roles/:id',
    requirePermission(PERMISSIONS.ROLE_MANAGE),
    validateRequest(updateRoleSchema),
    controller.updateRole
  );

  router.get(
    '/admin/allocation/policies',
    requirePermission(PERMISSIONS.ALLOCATION_MANAGE),
    controller.getAllocationPolicy
  );

  router.patch(
    '/admin/allocation/policies/:id',
    requirePermission(PERMISSIONS.ALLOCATION_MANAGE),
    validateRequest(updateAllocationPolicySchema),
    controller.updateAllocationPolicy
  );

  router.get(
    '/admin/allocation/queue',
    requirePermission(PERMISSIONS.ALLOCATION_MANAGE),
    controller.getAllocationQueue
  );

  router.post(
    '/admin/allocation/preview',
    requirePermission(PERMISSIONS.LEAD_ASSIGN),
    validateRequest(previewAllocationSchema),
    controller.previewAssignment
  );

  router.post(
    '/admin/allocation/run',
    requirePermission(PERMISSIONS.ALLOCATION_MANAGE),
    validateRequest(runAllocationBatchSchema),
    controller.runAllocationBatch
  );

  router.post(
    '/admin/leads/:id/assign',
    requirePermission(PERMISSIONS.LEAD_ASSIGN),
    validateRequest(assignLeadSchema),
    controller.assignLead
  );

  router.post(
    '/admin/leads/:id/reassign',
    requirePermission(PERMISSIONS.LEAD_REASSIGN),
    validateRequest(assignLeadSchema),
    controller.assignLead
  );

  router.get(
    '/admin/tasks',
    requirePermission(PERMISSIONS.TASK_READ_ALL),
    validateRequest(listAdminTasksSchema),
    controller.listAdminTasks
  );

  return router;
}
