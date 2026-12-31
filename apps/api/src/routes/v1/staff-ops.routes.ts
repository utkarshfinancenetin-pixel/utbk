import express, { type Router } from 'express';
import { PERMISSIONS } from '@utkarsh/contracts';
import type { StaffOpsController } from '../../controllers/index.js';
import {
  requireAuth,
  requirePermission,
  validateRequest,
} from '../../middleware/index.js';
import {
  createStaffTaskSchema,
  listNotificationsSchema,
  listStaffLeadsSchema,
  listStaffTasksSchema,
  notificationIdParamSchema,
  staffLeadDispositionSchema,
  staffLeadIdParamSchema,
  staffLeadNoteSchema,
  updateStaffTaskSchema,
} from '../../schemas/index.js';

export function createStaffOpsRouter(controller: StaffOpsController): Router {
  const router = express.Router();

  router.get(
    '/staff/dashboard',
    requirePermission(PERMISSIONS.LEAD_READ_OWN),
    controller.getDashboard
  );

  router.get(
    '/staff/leads',
    requirePermission(PERMISSIONS.LEAD_READ_OWN),
    validateRequest(listStaffLeadsSchema),
    controller.listLeads
  );

  router.get(
    '/staff/leads/:id',
    requirePermission(PERMISSIONS.LEAD_READ_OWN),
    validateRequest(staffLeadIdParamSchema),
    controller.getLeadDetail
  );

  router.post(
    '/staff/leads/:id/contact-attempts',
    requirePermission(PERMISSIONS.LEAD_UPDATE_OWN),
    validateRequest(staffLeadDispositionSchema),
    controller.logContactAttempt
  );

  router.post(
    '/staff/leads/:id/disposition',
    requirePermission(PERMISSIONS.LEAD_UPDATE_OWN),
    validateRequest(staffLeadDispositionSchema),
    controller.logContactAttempt
  );

  router.post(
    '/staff/leads/:id/notes',
    requirePermission(PERMISSIONS.LEAD_UPDATE_OWN),
    validateRequest(staffLeadNoteSchema),
    controller.addLeadNote
  );

  router.get(
    '/staff/tasks',
    requirePermission(PERMISSIONS.TASK_READ_OWN),
    validateRequest(listStaffTasksSchema),
    controller.listTasks
  );

  router.post(
    '/staff/tasks',
    requirePermission(PERMISSIONS.TASK_WRITE_OWN),
    validateRequest(createStaffTaskSchema),
    controller.createTask
  );

  router.patch(
    '/staff/tasks/:id',
    requirePermission(PERMISSIONS.TASK_WRITE_OWN),
    validateRequest(updateStaffTaskSchema),
    controller.updateTask
  );

  router.get(
    '/notifications',
    requireAuth,
    validateRequest(listNotificationsSchema),
    controller.listNotifications
  );

  router.patch(
    '/notifications/:id/read',
    requireAuth,
    validateRequest(notificationIdParamSchema),
    controller.markNotificationRead
  );

  router.post(
    '/notifications/read-all',
    requireAuth,
    controller.markAllNotificationsRead
  );

  router.get('/events/stream', requireAuth, controller.streamEvents);

  return router;
}
