export const OUTBOX_EVENT_TYPES = {
  IDENTITY_USER_REGISTERED: 'identity.user_registered.v1',
  IDENTITY_CONTACT_VERIFIED: 'identity.contact_verified.v1',
  IDENTITY_STAFF_INVITED: 'identity.staff_invited.v1',
  IDENTITY_SESSION_REVOKED: 'identity.session_revoked.v1',

  LEAD_CREATED: 'lead.created.v1',
  LEAD_DUPLICATE_FLAGGED: 'lead.duplicate_flagged.v1',
  LEAD_QUEUED: 'lead.queued.v1',
  LEAD_ASSIGNED: 'lead.assigned.v1',
  LEAD_REASSIGNED: 'lead.reassigned.v1',
  LEAD_CONTACT_UPDATED: 'lead.contact_updated.v1',
  LEAD_CLOSED: 'lead.closed.v1',

  CUSTOMER_PROFILE_UPDATED: 'customer.profile_updated.v1',
  CONSENT_GRANTED: 'consent.granted.v1',
  CONSENT_REVOKED: 'consent.revoked.v1',
  PRIVACY_REQUESTED: 'privacy.requested.v1',

  APPLICATION_DRAFT_CREATED: 'application.draft_created.v1',
  APPLICATION_STEP_SAVED: 'application.step_saved.v1',
  APPLICATION_SUBMITTED: 'application.submitted.v1',
  APPLICATION_STATUS_CHANGED: 'application.status_changed.v1',
  APPLICATION_INFORMATION_REQUESTED: 'application.information_requested.v1',
  APPLICATION_LENDER_HANDOFF_REQUESTED: 'application.lender_handoff_requested.v1',
  APPLICATION_LENDER_OUTCOME_RECORDED: 'application.lender_outcome_recorded.v1',
  APPLICATION_WITHDRAWN: 'application.withdrawn.v1',

  DOCUMENT_UPLOAD_CONFIRMED: 'document.upload_confirmed.v1',
  DOCUMENT_SCAN_COMPLETED: 'document.scan_completed.v1',
  DOCUMENT_REVIEWED: 'document.reviewed.v1',
  DOCUMENT_REPLACEMENT_REQUESTED: 'document.replacement_requested.v1',
  DOCUMENT_DELETED: 'document.deleted.v1',

  STAFF_AVAILABILITY_CHANGED: 'staff.availability_changed.v1',
  STAFF_DEACTIVATED: 'staff.deactivated.v1',
  ALLOCATION_QUOTA_CHANGED: 'allocation.quota_changed.v1',
  ALLOCATION_CAPACITY_AVAILABLE: 'allocation.capacity_available.v1',

  TASK_CREATED: 'task.created.v1',
  TASK_DUE: 'task.due.v1',
  TASK_COMPLETED: 'task.completed.v1',
  TASK_ESCALATED: 'task.escalated.v1',

  SUPPORT_TICKET_CREATED: 'support.ticket_created.v1',
  SUPPORT_TICKET_ASSIGNED: 'support.ticket_assigned.v1',
  SUPPORT_CUSTOMER_MESSAGE_ADDED: 'support.customer_message_added.v1',
  SUPPORT_INTERNAL_NOTE_ADDED: 'support.internal_note_added.v1',
  SUPPORT_TICKET_RESOLVED: 'support.ticket_resolved.v1',
  SUPPORT_TICKET_REOPENED: 'support.ticket_reopened.v1',

  PAYMENT_STATUS_VERIFIED: 'payment.status_verified.v1',
  PAYMENT_RECONCILIATION_REQUIRED: 'payment.reconciliation_required.v1',
  PAYMENT_REFUNDED: 'payment.refunded.v1',
  RECEIPT_GENERATED: 'receipt.generated.v1',

  NOTIFICATION_REQUESTED: 'notification.requested.v1',
  COMMUNICATION_DELIVERY_UPDATED: 'communication.delivery_updated.v1',
  AUDIT_SECURITY_EVENT: 'audit.security_event.v1',
  REPORT_EXPORT_REQUESTED: 'report.export_requested.v1',
} as const;

export type OutboxEventType = (typeof OUTBOX_EVENT_TYPES)[keyof typeof OUTBOX_EVENT_TYPES];

export interface OutboxEventEnvelope<TPayload = Record<string, unknown>> {
  eventId: string;
  eventType: OutboxEventType;
  aggregateType: string;
  aggregateId: string;
  aggregateVersion: number;
  occurredAt: string;
  correlationId: string;
  causationId?: string | null;
  actorId?: string | null;
  actorType?: 'USER' | 'SYSTEM' | 'WEBHOOK' | 'WORKER';
  schemaVersion: number;
  payload: TPayload;
}
