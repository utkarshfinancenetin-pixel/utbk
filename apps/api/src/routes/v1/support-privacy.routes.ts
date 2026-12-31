import express, { type Router } from 'express';
import { PERMISSIONS } from '@utkarsh/contracts';
import type { SupportPrivacyController } from '../../controllers/index.js';
import { requirePermission, validateRequest } from '../../middleware/index.js';
import {
  addCustomerTicketMessageSchema,
  addInternalTicketNoteSchema,
  addStaffTicketReplySchema,
  assignTicketSchema,
  createCustomerTicketSchema,
  createPrivacyRequestSchema,
  escalateTicketSchema,
  listAdminPrivacyRequestsSchema,
  listAdminTicketsSchema,
  listCommunicationSettingsSchema,
  listCustomerPrivacyRequestsSchema,
  listCustomerTicketsSchema,
  listStaffTicketsSchema,
  processPrivacyRequestSchema,
  reopenCustomerTicketSchema,
  revokeConsentSchema,
  supportTicketIdParamSchema,
  transitionTicketSchema,
  updateCommunicationTemplateSchema,
  updateCustomerPreferencesSchema,
} from '../../schemas/index.js';

export function createSupportPrivacyRouter(
  controller: SupportPrivacyController
): Router {
  const router = express.Router();

  // ================= CUSTOMER SUPPORT =================
  router.get(
    '/customer/support/tickets',
    requirePermission(PERMISSIONS.SUPPORT_TICKET_READ_OWN),
    validateRequest(listCustomerTicketsSchema),
    controller.listCustomerTickets
  );

  router.post(
    '/customer/support/tickets',
    requirePermission(PERMISSIONS.SUPPORT_TICKET_CREATE),
    validateRequest(createCustomerTicketSchema),
    controller.createCustomerTicket
  );

  router.get(
    '/customer/support/tickets/:id',
    requirePermission(PERMISSIONS.SUPPORT_TICKET_READ_OWN),
    validateRequest(supportTicketIdParamSchema),
    controller.getTicketDetail
  );

  router.post(
    '/customer/support/tickets/:id/messages',
    requirePermission(PERMISSIONS.SUPPORT_TICKET_REPLY),
    validateRequest(addCustomerTicketMessageSchema),
    controller.addCustomerMessage
  );

  router.post(
    '/customer/support/tickets/:id/reopen',
    requirePermission(PERMISSIONS.SUPPORT_TICKET_REPLY),
    validateRequest(reopenCustomerTicketSchema),
    controller.reopenCustomerTicket
  );

  // ================= CUSTOMER CONSENTS & DPDP PRIVACY =================
  router.get(
    '/customer/consents',
    requirePermission(PERMISSIONS.APPLICATION_READ_OWN),
    controller.getCustomerConsents
  );

  router.patch(
    '/customer/preferences',
    requirePermission(PERMISSIONS.APPLICATION_READ_OWN),
    validateRequest(updateCustomerPreferencesSchema),
    controller.updateCustomerPreferences
  );

  router.post(
    '/customer/consents/:purpose/revoke',
    requirePermission(PERMISSIONS.APPLICATION_READ_OWN),
    validateRequest(revokeConsentSchema),
    controller.revokeConsent
  );

  router.get(
    '/customer/privacy-requests',
    requirePermission(PERMISSIONS.APPLICATION_READ_OWN),
    validateRequest(listCustomerPrivacyRequestsSchema),
    controller.listCustomerPrivacyRequests
  );

  router.post(
    '/customer/privacy-requests',
    requirePermission(PERMISSIONS.APPLICATION_READ_OWN),
    validateRequest(createPrivacyRequestSchema),
    controller.createCustomerPrivacyRequest
  );

  // ================= STAFF SUPPORT QUEUE =================
  router.get(
    '/staff/support/tickets',
    requirePermission(PERMISSIONS.SUPPORT_TICKET_READ_ASSIGNED),
    validateRequest(listStaffTicketsSchema),
    controller.listOperationalTickets
  );

  router.get(
    '/staff/support/tickets/:id',
    requirePermission(PERMISSIONS.SUPPORT_TICKET_READ_ASSIGNED),
    validateRequest(supportTicketIdParamSchema),
    controller.getTicketDetail
  );

  router.post(
    '/staff/support/tickets/:id/messages',
    requirePermission(PERMISSIONS.SUPPORT_TICKET_REPLY),
    validateRequest(addStaffTicketReplySchema),
    controller.addStaffReply
  );

  router.post(
    '/staff/support/tickets/:id/internal-notes',
    requirePermission(PERMISSIONS.SUPPORT_TICKET_INTERNAL_NOTE),
    validateRequest(addInternalTicketNoteSchema),
    controller.addInternalNote
  );

  router.post(
    '/staff/support/tickets/:id/escalate',
    requirePermission(PERMISSIONS.SUPPORT_TICKET_ESCALATE),
    validateRequest(escalateTicketSchema),
    controller.escalateTicket
  );

  // ================= ADMIN SUPPORT, PRIVACY & COMMS SETTINGS =================
  router.get(
    '/admin/support/tickets',
    requirePermission(PERMISSIONS.SUPPORT_TICKET_READ_ALL),
    validateRequest(listAdminTicketsSchema),
    controller.listOperationalTickets
  );

  router.get(
    '/admin/support/tickets/:id',
    requirePermission(PERMISSIONS.SUPPORT_TICKET_READ_ALL),
    validateRequest(supportTicketIdParamSchema),
    controller.getTicketDetail
  );

  router.post(
    '/admin/support/tickets/:id/assign',
    requirePermission(PERMISSIONS.SUPPORT_TICKET_ASSIGN),
    validateRequest(assignTicketSchema),
    controller.assignTicket
  );

  router.post(
    '/admin/support/tickets/:id/escalate',
    requirePermission(PERMISSIONS.SUPPORT_TICKET_ESCALATE),
    validateRequest(escalateTicketSchema),
    controller.escalateTicket
  );

  router.post(
    '/admin/support/tickets/:id/transitions',
    requirePermission(PERMISSIONS.SUPPORT_TICKET_TRANSITION),
    validateRequest(transitionTicketSchema),
    controller.transitionTicket
  );

  router.post(
    '/admin/support/tickets/:id/messages',
    requirePermission(PERMISSIONS.SUPPORT_TICKET_REPLY),
    validateRequest(addStaffTicketReplySchema),
    controller.addStaffReply
  );

  router.post(
    '/admin/support/tickets/:id/internal-notes',
    requirePermission(PERMISSIONS.SUPPORT_TICKET_INTERNAL_NOTE),
    validateRequest(addInternalTicketNoteSchema),
    controller.addInternalNote
  );

  router.post(
    '/admin/support/sla-sweep',
    requirePermission(PERMISSIONS.SUPPORT_TICKET_ESCALATE),
    controller.runSlaSweep
  );

  router.get(
    '/admin/privacy-requests',
    requirePermission(PERMISSIONS.PRIVACY_MANAGE),
    validateRequest(listAdminPrivacyRequestsSchema),
    controller.listAdminPrivacyRequests
  );

  router.patch(
    '/admin/privacy-requests/:id',
    requirePermission(PERMISSIONS.PRIVACY_MANAGE),
    validateRequest(processPrivacyRequestSchema),
    controller.processPrivacyRequest
  );

  router.get(
    '/admin/settings/communications',
    requirePermission(PERMISSIONS.SETTINGS_MANAGE),
    validateRequest(listCommunicationSettingsSchema),
    controller.listCommunicationSettings
  );

  router.patch(
    '/admin/settings/communications/templates/:id',
    requirePermission(PERMISSIONS.SETTINGS_MANAGE),
    validateRequest(updateCommunicationTemplateSchema),
    controller.updateCommunicationTemplate
  );

  return router;
}
