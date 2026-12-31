export const USER_ROLES = [
  'SUPER_ADMIN',
  'ADMIN',
  'TEAM_LEAD',
  'STAFF',
  'SUPPORT_AGENT',
  'FINANCE_REVIEWER',
  'AUDITOR',
  'CUSTOMER',
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const INTERNAL_ROLES: readonly UserRole[] = [
  'SUPER_ADMIN',
  'ADMIN',
  'TEAM_LEAD',
  'STAFF',
  'SUPPORT_AGENT',
  'FINANCE_REVIEWER',
  'AUDITOR',
];

export const PERMISSIONS = {
  LEAD_READ_OWN: 'lead.read.own',
  LEAD_READ_TEAM: 'lead.read.team',
  LEAD_READ_ALL: 'lead.read.all',
  LEAD_CREATE: 'lead.create',
  LEAD_UPDATE_OWN: 'lead.update.own',
  LEAD_ASSIGN: 'lead.assign',
  LEAD_REASSIGN: 'lead.reassign',
  LEAD_CLOSE: 'lead.close',
  LEAD_IMPORT: 'lead.import',

  CUSTOMER_READ_ALL: 'customer.read.all',
  CUSTOMER_READ_SCOPED: 'customer.read.scoped',

  APPLICATION_READ_OWN: 'application.read.own',
  APPLICATION_READ_ASSIGNED: 'application.read.assigned',
  APPLICATION_READ_ALL: 'application.read.all',
  APPLICATION_WRITE_OWN: 'application.write.own',
  APPLICATION_REVIEW: 'application.review',
  APPLICATION_TRANSITION: 'application.transition',
  APPLICATION_INFO_REQUEST: 'application.info_request',
  APPLICATION_LENDER_HANDOFF: 'application.lender_handoff',
  APPLICATION_LENDER_OUTCOME: 'application.lender_outcome',

  DOCUMENT_REQUEST: 'document.request',
  DOCUMENT_REVIEW: 'document.review',
  DOCUMENT_DOWNLOAD_OWN: 'document.download.own',
  DOCUMENT_DOWNLOAD_CASE: 'document.download.case',

  STAFF_READ: 'staff.read',
  STAFF_MANAGE: 'staff.manage',
  ROLE_MANAGE: 'role.manage',
  ALLOCATION_MANAGE: 'allocation.manage',

  TASK_READ_OWN: 'task.read.own',
  TASK_READ_ALL: 'task.read.all',
  TASK_WRITE_OWN: 'task.write.own',
  TASK_MANAGE_ALL: 'task.manage.all',

  SUPPORT_TICKET_CREATE: 'support.ticket.create',
  SUPPORT_TICKET_READ_OWN: 'support.ticket.read.own',
  SUPPORT_TICKET_READ_ASSIGNED: 'support.ticket.read.assigned',
  SUPPORT_TICKET_READ_ALL: 'support.ticket.read.all',
  SUPPORT_TICKET_REPLY: 'support.ticket.reply',
  SUPPORT_TICKET_INTERNAL_NOTE: 'support.ticket.internal_note',
  SUPPORT_TICKET_ASSIGN: 'support.ticket.assign',
  SUPPORT_TICKET_ESCALATE: 'support.ticket.escalate',
  SUPPORT_TICKET_TRANSITION: 'support.ticket.transition',

  PAYMENT_READ_OWN: 'payment.read.own',
  PAYMENT_READ_ALL: 'payment.read.all',
  PAYMENT_RECONCILE: 'payment.reconcile',

  REPORT_READ: 'report.read',
  REPORT_EXPORT: 'report.export',
  AUDIT_READ: 'audit.read',
  SETTINGS_MANAGE: 'settings.manage',
  PRIVACY_MANAGE: 'privacy.manage',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];
