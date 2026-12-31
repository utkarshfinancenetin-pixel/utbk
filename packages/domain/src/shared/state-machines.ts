import {
  APPLICATION_TRANSITIONS,
  DOCUMENT_TRANSITIONS,
  LEAD_TRANSITIONS,
  PAYMENT_TRANSITIONS,
  TICKET_TRANSITIONS,
  type ApplicationStatus,
  type DocumentStatus,
  type LeadStatus,
  type OutboxEventEnvelope,
  type OutboxEventType,
  type PaymentStatus,
  type TicketStatus,
} from '@utkarsh/contracts';
import { InvalidTransitionError } from './errors.js';
import crypto from 'node:crypto';

export function assertValidTransition<T extends string>(
  entityName: string,
  transitions: Record<T, readonly T[]>,
  from: T,
  to: T
): void {
  if (from === to) return;
  const allowed = transitions[from] ?? [];
  if (!allowed.includes(to)) {
    throw InvalidTransitionError(`${entityName} cannot transition from ${from} to ${to}`);
  }
}

export const assertLeadTransition = (from: LeadStatus, to: LeadStatus): void =>
  assertValidTransition('Lead', LEAD_TRANSITIONS, from, to);

export const assertApplicationTransition = (from: ApplicationStatus, to: ApplicationStatus): void =>
  assertValidTransition('Application', APPLICATION_TRANSITIONS, from, to);

export const assertDocumentTransition = (from: DocumentStatus, to: DocumentStatus): void =>
  assertValidTransition('Document', DOCUMENT_TRANSITIONS, from, to);

export const assertTicketTransition = (from: TicketStatus, to: TicketStatus): void =>
  assertValidTransition('SupportTicket', TICKET_TRANSITIONS, from, to);

export const assertPaymentTransition = (from: PaymentStatus, to: PaymentStatus): void =>
  assertValidTransition('PaymentRecord', PAYMENT_TRANSITIONS, from, to);

export interface CustomerApplicationDisplayInfo {
  label: string;
  explanation: string;
  nextActionLabel: string;
  nextActionOwner: 'CUSTOMER' | 'STAFF' | 'ADMIN' | 'LENDER' | 'NONE';
}

export function getCustomerApplicationStatusInfo(status: ApplicationStatus): CustomerApplicationDisplayInfo {
  switch (status) {
    case 'DRAFT':
      return {
        label: 'Draft Saved',
        explanation: 'Your application draft is saved. Complete the remaining steps and submit when ready.',
        nextActionLabel: 'Continue Application',
        nextActionOwner: 'CUSTOMER',
      };
    case 'SUBMITTED':
      return {
        label: 'Submitted for Intake Review',
        explanation: 'We have received your application. Submitting an enquiry/application is not a loan approval.',
        nextActionLabel: 'Await Intake Verification',
        nextActionOwner: 'STAFF',
      };
    case 'INTAKE_REVIEW':
      return {
        label: 'Under Intake Review',
        explanation: 'Our team is checking your application completeness and eligibility parameters.',
        nextActionLabel: 'Review in Progress',
        nextActionOwner: 'ADMIN',
      };
    case 'DOCUMENTS_REQUIRED':
      return {
        label: 'Information / Action Requested',
        explanation: 'Additional details or clarifications were requested by the review desk.',
        nextActionLabel: 'Provide Requested Details',
        nextActionOwner: 'CUSTOMER',
      };
    case 'READY_FOR_AUTHORIZED_LENDER':
      return {
        label: 'Ready for Authorized Lender Handoff',
        explanation: 'Intake checks are complete; awaiting authorized lender transmission when enabled.',
        nextActionLabel: 'Pending Authorized Handoff',
        nextActionOwner: 'ADMIN',
      };
    case 'SENT_TO_LENDER':
    case 'UNDER_LENDER_REVIEW':
      return {
        label: 'Under Authorized Lender Review',
        explanation: 'Your request is being evaluated independently by the authorized lending partner.',
        nextActionLabel: 'Await Lender Evaluation',
        nextActionOwner: 'LENDER',
      };
    case 'LENDER_DECISION_RECORDED':
      return {
        label: 'Lender Outcome Recorded',
        explanation: 'An authorized lender update has been recorded.',
        nextActionLabel: 'View Recorded Outcome',
        nextActionOwner: 'ADMIN',
      };
    case 'LENDER_CONFIRMED_APPROVED':
      return {
        label: 'Lender Confirmed Approved',
        explanation: 'Confirmed directly by the authorized lending partner. Review official KFS terms.',
        nextActionLabel: 'Review Lender Terms',
        nextActionOwner: 'CUSTOMER',
      };
    case 'LENDER_CONFIRMED_DECLINED':
      return {
        label: 'Lender Confirmed Declined',
        explanation: 'The lending partner could not approve this request under current underwriting criteria.',
        nextActionLabel: 'Contact Support for Guidance',
        nextActionOwner: 'NONE',
      };
    case 'LENDER_CONFIRMED_OTHER':
      return {
        label: 'Lender Decision Updated',
        explanation: 'The lending partner recorded a conditional or alternate update.',
        nextActionLabel: 'Review Case Details',
        nextActionOwner: 'CUSTOMER',
      };
    case 'WITHDRAWN':
      return {
        label: 'Withdrawn by Applicant',
        explanation: 'You withdrew this application. No further credit processing will occur.',
        nextActionLabel: 'Closed (Withdrawn)',
        nextActionOwner: 'NONE',
      };
    case 'CLOSED':
      return {
        label: 'Closed',
        explanation: 'This case has been closed.',
        nextActionLabel: 'Closed',
        nextActionOwner: 'NONE',
      };
  }
}

export function buildOutboxEvent<TPayload extends Record<string, unknown>>(params: {
  eventType: OutboxEventType;
  aggregateType: string;
  aggregateId: string;
  aggregateVersion: number;
  correlationId: string;
  causationId?: string | null;
  actorId?: string | null;
  actorType?: 'USER' | 'SYSTEM' | 'WEBHOOK' | 'WORKER';
  schemaVersion?: number;
  payload: TPayload;
}): OutboxEventEnvelope<TPayload> {
  return {
    eventId: crypto.randomUUID(),
    eventType: params.eventType,
    aggregateType: params.aggregateType,
    aggregateId: params.aggregateId,
    aggregateVersion: params.aggregateVersion,
    occurredAt: new Date().toISOString(),
    correlationId: params.correlationId,
    causationId: params.causationId ?? null,
    actorId: params.actorId ?? null,
    actorType: params.actorType ?? 'SYSTEM',
    schemaVersion: params.schemaVersion ?? 1,
    payload: params.payload,
  };
}
