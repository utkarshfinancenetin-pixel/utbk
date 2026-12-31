import crypto from 'node:crypto';
import {
  OUTBOX_EVENT_TYPES,
  PERMISSIONS,
  PRIORITY_SLA_HOURS,
  normalizeIndianPhone,
  type TicketStatus,
} from '@utkarsh/contracts';
import {
  BadInputError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../shared/errors.js';
import {
  assertInternalMfa,
  assertPermission,
  hasPermission,
  type AuthActorContext,
} from '../../shared/rbac.js';
import {
  assertTicketTransition,
  buildOutboxEvent,
} from '../../shared/state-machines.js';
import type { AuditRepositoryPort, UnitOfWork } from '../../shared/ports.js';
import type { OutboxStorePort } from '../identity/identity.ports.js';
import type {
  SupportRepositoryPort,
  SupportTicketDetail,
  SupportTicketRecord,
  TicketMessageRecord,
  TicketPriority,
} from './support.ports.js';

function computeSlaDue(priority: TicketPriority, from = new Date()): Date {
  return new Date(from.getTime() + PRIORITY_SLA_HOURS[priority] * 60 * 60 * 1000);
}

function resumeSlaDue(ticket: SupportTicketRecord, now = new Date()): Date | null {
  if (!ticket.slaDueAt) return computeSlaDue(ticket.priority, now);
  if (!ticket.slaPausedAt) return new Date(ticket.slaDueAt);
  const pausedMs = Math.max(0, now.getTime() - new Date(ticket.slaPausedAt).getTime());
  return new Date(new Date(ticket.slaDueAt).getTime() + pausedMs);
}

export type SupportService = ReturnType<typeof SupportService>;

export function SupportService(
  uow: UnitOfWork,
  repo: SupportRepositoryPort,
  outbox: OutboxStorePort,
  audit: AuditRepositoryPort
) {
  async function assertTicketReadAccess(actor: AuthActorContext, ticket: SupportTicketRecord): Promise<void> {
    if (hasPermission(actor, PERMISSIONS.SUPPORT_TICKET_READ_ALL)) {
      assertInternalMfa(actor);
      return;
    }
    if (hasPermission(actor, PERMISSIONS.SUPPORT_TICKET_READ_ASSIGNED)) {
      assertInternalMfa(actor);
      const staffId = await repo.findStaffIdByUserId(actor.userId);
      if (!staffId || ticket.assignedStaffId !== staffId) {
        throw ForbiddenError('Support ticket is not assigned to you');
      }
      return;
    }
    assertPermission(actor, PERMISSIONS.SUPPORT_TICKET_READ_OWN);
    const customer = await repo.findCustomerIdByUserId(actor.userId);
    if (!customer || ticket.customerId !== customer.customerId) {
      throw ForbiddenError('Access denied for this support ticket');
    }
  }

  async function assertStaffTicketWriteAccess(actor: AuthActorContext, ticket: SupportTicketRecord, tx: Parameters<SupportRepositoryPort['findTicketById']>[1]): Promise<void> {
    if (hasPermission(actor, PERMISSIONS.SUPPORT_TICKET_READ_ALL)) return;
    const staffId = await repo.findStaffIdByUserId(actor.userId, tx);
    if (!staffId || ticket.assignedStaffId !== staffId) {
      throw ForbiddenError('Support ticket is not assigned to you');
    }
  }

  return {
    async createPublicGrievance(input: {
    fullName: string;
    email?: string | null;
    phone: string;
    category: string;
    subject: string;
    message: string;
    applicationReference?: string | null;
    ipAddress?: string | null;
    requestId?: string | null;
  }): Promise<{ ticket: SupportTicketRecord; ackMessage: string }> {
    const normalizedPhone = normalizeIndianPhone(input.phone);
    if (!normalizedPhone) {
      throw BadInputError('Valid 10-digit Indian mobile number is required');
    }
    const cleanSubject = input.subject.trim();
    const cleanBody = input.message.trim();
    if (!cleanSubject || !cleanBody) {
      throw BadInputError('Grievance subject and description are required');
    }

    const correlationId = input.requestId || crypto.randomUUID();
    const slaDue = computeSlaDue('HIGH');

    const ticket = await uow.runInTransaction(async (tx) => {
      const teamId = await repo.findSupportTeamId(tx);
      const created = await repo.createTicket(
        {
          publicContactName: input.fullName.trim(),
          publicContactEmail: input.email?.trim() || null,
          publicContactPhone: normalizedPhone,
          category: input.category,
          subject: input.applicationReference
            ? `[${input.applicationReference.trim()}] ${cleanSubject}`.slice(0, 200)
            : cleanSubject,
          priority: 'HIGH',
          assignedTeamId: teamId,
          slaDueAt: slaDue,
        },
        tx
      );

      await repo.addMessage(
        {
          ticketId: created.id,
          senderUserId: null,
          senderRole: 'PUBLIC_GRIEVANCE',
          messageType: 'CUSTOMER_VISIBLE',
          body: cleanBody,
        },
        tx
      );

      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.SUPPORT_TICKET_CREATED,
          aggregateType: 'SUPPORT_TICKET',
          aggregateId: created.id,
          aggregateVersion: created.version,
          correlationId,
          actorType: 'SYSTEM',
          payload: {
            referenceCode: created.referenceCode,
            category: created.category,
            priority: created.priority,
            isPublicGrievance: true,
          },
        }),
        tx
      );

      if (input.email?.trim()) {
        await outbox.enqueue(
          buildOutboxEvent({
            eventType: OUTBOX_EVENT_TYPES.NOTIFICATION_REQUESTED,
            aggregateType: 'SUPPORT_TICKET',
            aggregateId: created.id,
            aggregateVersion: created.version,
            correlationId,
            actorType: 'SYSTEM',
            payload: {
              channel: 'EMAIL',
              templateKey: 'TICKET_CREATED',
              recipientContact: input.email.trim(),
              variables: {
                referenceCode: created.referenceCode,
                subject: `Grievance Registered — ${created.referenceCode}`,
                body: `Dear ${input.fullName.trim()}, your grievance (${created.referenceCode}) has been logged with Utkarsh Finance Grievance Desk. Target response SLA: ${PRIORITY_SLA_HOURS.HIGH} hours.`,
              },
            },
          }),
          tx
        );
      }

      await audit.record(
        {
          actorUserId: null,
          actorRoles: ['PUBLIC'],
          action: 'support.grievance_created',
          entityType: 'SUPPORT_TICKET',
          entityId: created.id,
          requestId: correlationId,
          ipAddress: input.ipAddress ?? null,
          outcome: 'SUCCESS',
        },
        tx
      );

      return created;
    });

    return {
      ticket,
      ackMessage:
        'Your grievance has been logged. Never share OTPs, passwords or advance fees with anyone claiming to fast-track loans.',
    };
  },

    async createCustomerTicket(actor: AuthActorContext, input: {
      category: string;
      subject: string;
      message: string;
      applicationId?: string | null;
      priority?: TicketPriority;
      requestId?: string | null;
    }): Promise<SupportTicketDetail> {
    assertPermission(actor, PERMISSIONS.SUPPORT_TICKET_CREATE);
    const correlationId = input.requestId || crypto.randomUUID();
    const priority: TicketPriority = input.priority ?? (input.category === 'COMPLAINT' ? 'HIGH' : 'MEDIUM');
    const slaDue = computeSlaDue(priority);

    return uow.runInTransaction(async (tx) => {
      const customer = await repo.findCustomerIdByUserId(actor.userId, tx);
      if (!customer) {
        throw BadInputError('Customer profile not found');
      }
      if (input.applicationId) {
        const owns = await repo.checkApplicationOwnership(input.applicationId, customer.customerId, tx);
        if (!owns) {
          throw ForbiddenError('Cannot link support ticket to an application you do not own');
        }
      }
      const teamId = await repo.findSupportTeamId(tx);
      const created = await repo.createTicket(
        {
          customerId: customer.customerId,
          applicationId: input.applicationId ?? null,
          category: input.category,
          subject: input.subject.trim(),
          priority,
          assignedTeamId: teamId,
          slaDueAt: slaDue,
        },
        tx
      );
      await repo.addMessage(
        {
          ticketId: created.id,
          senderUserId: actor.userId,
          senderRole: 'CUSTOMER',
          messageType: 'CUSTOMER_VISIBLE',
          body: input.message.trim(),
        },
        tx
      );

      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.SUPPORT_TICKET_CREATED,
          aggregateType: 'SUPPORT_TICKET',
          aggregateId: created.id,
          aggregateVersion: created.version,
          correlationId,
          actorId: actor.userId,
          actorType: 'USER',
          payload: {
            referenceCode: created.referenceCode,
            category: created.category,
            priority: created.priority,
          },
        }),
        tx
      );

      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.NOTIFICATION_REQUESTED,
          aggregateType: 'SUPPORT_TICKET',
          aggregateId: created.id,
          aggregateVersion: created.version,
          correlationId,
          actorType: 'SYSTEM',
          payload: {
            channel: 'IN_APP',
            templateKey: 'TICKET_CREATED',
            recipientUserId: actor.userId,
            title: `Support Ticket ${created.referenceCode} Logged`,
            message: `We received "${created.subject}". Our team will reply per SLA.`,
            actionUrl: `/customer/support/${created.id}`,
          },
        }),
        tx
      );

      if (customer.email) {
        await outbox.enqueue(
          buildOutboxEvent({
            eventType: OUTBOX_EVENT_TYPES.NOTIFICATION_REQUESTED,
            aggregateType: 'SUPPORT_TICKET',
            aggregateId: created.id,
            aggregateVersion: created.version,
            correlationId,
            actorType: 'SYSTEM',
            payload: {
              channel: 'EMAIL',
              templateKey: 'TICKET_CREATED',
              recipientUserId: actor.userId,
              recipientContact: customer.email,
              variables: {
                referenceCode: created.referenceCode,
                subject: `Support Ticket Logged — ${created.referenceCode}`,
                body: `Your support ticket ${created.referenceCode} has been registered. Sign in to track responses securely.`,
              },
            },
          }),
          tx
        );
      }

      const detail = await repo.getTicketDetail(created.id, false, tx);
      if (!detail) throw NotFoundError('Ticket not found after creation');
      return detail;
    });
  },

    async listTickets(actor: AuthActorContext, filter: {
      status?: TicketStatus;
      priority?: TicketPriority;
      slaBreachedOnly?: boolean;
      search?: string;
      limit: number;
      offset: number;
    }): Promise<{ items: SupportTicketRecord[]; total: number }> {
    if (hasPermission(actor, PERMISSIONS.SUPPORT_TICKET_READ_ALL)) {
      assertInternalMfa(actor);
      return repo.listTickets(filter);
    }
    if (hasPermission(actor, PERMISSIONS.SUPPORT_TICKET_READ_ASSIGNED)) {
      assertInternalMfa(actor);
      const staffId = await repo.findStaffIdByUserId(actor.userId);
      if (!staffId) return { items: [], total: 0 };
      return repo.listTickets({ ...filter, assignedStaffId: staffId });
    }
    assertPermission(actor, PERMISSIONS.SUPPORT_TICKET_READ_OWN);
    const customer = await repo.findCustomerIdByUserId(actor.userId);
    if (!customer) return { items: [], total: 0 };
    return repo.listTickets({ ...filter, customerId: customer.customerId });
  },

    async getTicketDetail(actor: AuthActorContext, ticketId: string): Promise<SupportTicketDetail> {
    const canSeeInternal = hasPermission(actor, PERMISSIONS.SUPPORT_TICKET_INTERNAL_NOTE);
    const ticket = await repo.findTicketById(ticketId);
    if (!ticket) {
      throw NotFoundError('Support ticket not found');
    }

    await assertTicketReadAccess(actor, ticket);

    const detail = await repo.getTicketDetail(ticketId, canSeeInternal);
    if (!detail) {
      throw NotFoundError('Support ticket not found');
    }
    // Defense in depth: never expose INTERNAL_NOTE messages to customer or non-internal actors
    return {
      ...detail,
      messages: canSeeInternal
        ? detail.messages
        : detail.messages.filter((m) => m.messageType === 'CUSTOMER_VISIBLE'),
    };
  },

    async addCustomerMessage(actor: AuthActorContext, ticketId: string, body: string, requestId?: string): Promise<TicketMessageRecord> {
    assertPermission(actor, PERMISSIONS.SUPPORT_TICKET_REPLY);
    const cleanBody = body.trim();
    if (!cleanBody) throw BadInputError('Message body cannot be empty');

    const correlationId = requestId || crypto.randomUUID();
    return uow.runInTransaction(async (tx) => {
      const customer = await repo.findCustomerIdByUserId(actor.userId, tx);
      const ticket = await repo.findTicketById(ticketId, tx);
      if (!ticket) throw NotFoundError('Support ticket not found');
      if (!customer || ticket.customerId !== customer.customerId) {
        throw ForbiddenError('You can only reply to your own support tickets');
      }
      if (ticket.status === 'CLOSED') {
        throw ConflictError('Closed tickets cannot receive new messages; open a new ticket instead');
      }

      const msg = await repo.addMessage(
        {
          ticketId,
          senderUserId: actor.userId,
          senderRole: 'CUSTOMER',
          messageType: 'CUSTOMER_VISIBLE',
          body: cleanBody,
        },
        tx
      );

      let nextStatus = ticket.status;
      if (ticket.status === 'WAITING_FOR_CUSTOMER' || ticket.status === 'RESOLVED') {
        nextStatus = ticket.status === 'RESOLVED' ? 'REOPENED' : 'IN_PROGRESS';
        assertTicketTransition(ticket.status, nextStatus);
        await repo.updateTicketState(
          {
            ticketId,
            expectedVersion: ticket.version,
            status: nextStatus,
            reason: 'Customer added reply',
            slaDueAt: ticket.status === 'WAITING_FOR_CUSTOMER' ? resumeSlaDue(ticket) : new Date(ticket.slaDueAt || Date.now()),
            slaPausedAt: null,
            actorUserId: actor.userId,
            recordHistory: true,
          },
          tx
        );
      }

      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.SUPPORT_CUSTOMER_MESSAGE_ADDED,
          aggregateType: 'SUPPORT_TICKET',
          aggregateId: ticketId,
          aggregateVersion: ticket.version,
          correlationId,
          actorId: actor.userId,
          actorType: 'USER',
          payload: { referenceCode: ticket.referenceCode, byRole: 'CUSTOMER' },
        }),
        tx
      );

      if (ticket.assignedStaffUserId) {
        await outbox.enqueue(
          buildOutboxEvent({
            eventType: OUTBOX_EVENT_TYPES.NOTIFICATION_REQUESTED,
            aggregateType: 'SUPPORT_TICKET',
            aggregateId: ticketId,
            aggregateVersion: ticket.version,
            correlationId,
            actorType: 'SYSTEM',
            payload: {
              channel: 'IN_APP',
              templateKey: 'TICKET_REPLIED',
              recipientUserId: ticket.assignedStaffUserId,
              title: `Customer Reply on ${ticket.referenceCode}`,
              message: `Applicant replied on ticket "${ticket.subject}".`,
              actionUrl: `/staff/support/${ticketId}`,
            },
          }),
          tx
        );
      }

      return msg;
    });
  },

    async addStaffReply(actor: AuthActorContext, ticketId: string, input: { body: string; nextStatus?: 'IN_PROGRESS' | 'WAITING_FOR_CUSTOMER' | 'RESOLVED'; resolutionReason?: string }, requestId?: string): Promise<TicketMessageRecord> {
    assertPermission(actor, PERMISSIONS.SUPPORT_TICKET_REPLY);
    assertInternalMfa(actor);
    const cleanBody = input.body.trim();
    if (!cleanBody) throw BadInputError('Reply body cannot be empty');

    const correlationId = requestId || crypto.randomUUID();
    return uow.runInTransaction(async (tx) => {
      const ticket = await repo.findTicketById(ticketId, tx);
      if (!ticket) throw NotFoundError('Support ticket not found');
      await assertStaffTicketWriteAccess(actor, ticket, tx);

      if (ticket.status === 'CLOSED') {
        throw ConflictError('Cannot reply to a closed ticket');
      }

      const msg = await repo.addMessage(
        {
          ticketId,
          senderUserId: actor.userId,
          senderRole: actor.roles[0] || 'STAFF',
          messageType: 'CUSTOMER_VISIBLE',
          body: cleanBody,
        },
        tx
      );

      const targetStatus: TicketStatus =
        input.nextStatus ?? (ticket.status === 'OPEN' || ticket.status === 'ASSIGNED' || ticket.status === 'REOPENED' ? 'IN_PROGRESS' : ticket.status);

      if (targetStatus !== ticket.status) {
        assertTicketTransition(ticket.status, targetStatus);
        const now = new Date();
        await repo.updateTicketState(
          {
            ticketId,
            expectedVersion: ticket.version,
            status: targetStatus,
            reason: input.resolutionReason ?? `Support team updated status to ${targetStatus}`,
            resolutionReason: targetStatus === 'RESOLVED' ? (input.resolutionReason ?? 'Resolved with customer update') : ticket.resolutionReason,
            slaDueAt: ticket.status === 'WAITING_FOR_CUSTOMER' ? resumeSlaDue(ticket, now) : undefined,
            slaPausedAt: targetStatus === 'WAITING_FOR_CUSTOMER' ? now : null,
            resolvedAt: targetStatus === 'RESOLVED' ? now : undefined,
            actorUserId: actor.userId,
            recordHistory: true,
          },
          tx
        );
      }

      await outbox.enqueue(
        buildOutboxEvent({
          eventType:
            targetStatus === 'RESOLVED'
              ? OUTBOX_EVENT_TYPES.SUPPORT_TICKET_RESOLVED
              : OUTBOX_EVENT_TYPES.SUPPORT_CUSTOMER_MESSAGE_ADDED,
          aggregateType: 'SUPPORT_TICKET',
          aggregateId: ticketId,
          aggregateVersion: ticket.version,
          correlationId,
          actorId: actor.userId,
          actorType: 'USER',
          payload: { referenceCode: ticket.referenceCode, byRole: 'STAFF', targetStatus },
        }),
        tx
      );

      // Lookup customer user_id if registered customer exists
      const customerEmail = ticket.customerEmail;
      if (ticket.customerId) {
        await outbox.enqueue(
          buildOutboxEvent({
            eventType: OUTBOX_EVENT_TYPES.NOTIFICATION_REQUESTED,
            aggregateType: 'SUPPORT_TICKET',
            aggregateId: ticketId,
            aggregateVersion: ticket.version,
            correlationId,
            actorType: 'SYSTEM',
            payload: {
              channel: 'IN_APP',
              templateKey: 'TICKET_REPLIED',
              customerId: ticket.customerId,
              title: `Support Reply on ${ticket.referenceCode}`,
              message: `Support updated your ticket "${ticket.subject}". Status: ${targetStatus}.`,
              actionUrl: `/customer/support/${ticketId}`,
            },
          }),
          tx
        );
      }
      if (customerEmail) {
        await outbox.enqueue(
          buildOutboxEvent({
            eventType: OUTBOX_EVENT_TYPES.NOTIFICATION_REQUESTED,
            aggregateType: 'SUPPORT_TICKET',
            aggregateId: ticketId,
            aggregateVersion: ticket.version,
            correlationId,
            actorType: 'SYSTEM',
            payload: {
              channel: 'EMAIL',
              templateKey: 'TICKET_REPLIED',
              recipientContact: customerEmail,
              variables: {
                referenceCode: ticket.referenceCode,
                subject: `Update on Support Ticket ${ticket.referenceCode}`,
                body: `A customer-visible response has been posted on support ticket ${ticket.referenceCode}. Please sign in to the Utkarsh Finance portal to view and reply.`,
              },
            },
          }),
          tx
        );
      }

      return msg;
    });
  },

    async addInternalNote(actor: AuthActorContext, ticketId: string, body: string, requestId?: string): Promise<TicketMessageRecord> {
    assertPermission(actor, PERMISSIONS.SUPPORT_TICKET_INTERNAL_NOTE);
    assertInternalMfa(actor);
    const cleanBody = body.trim();
    if (!cleanBody) throw BadInputError('Internal note cannot be empty');

    const correlationId = requestId || crypto.randomUUID();
    return uow.runInTransaction(async (tx) => {
      const ticket = await repo.findTicketById(ticketId, tx);
      if (!ticket) throw NotFoundError('Support ticket not found');
      await assertStaffTicketWriteAccess(actor, ticket, tx);

      const note = await repo.addMessage(
        {
          ticketId,
          senderUserId: actor.userId,
          senderRole: actor.roles[0] || 'STAFF',
          messageType: 'INTERNAL_NOTE',
          body: cleanBody,
        },
        tx
      );

      // Strictly emit internal note event ONLY; NEVER emit NOTIFICATION_REQUESTED or notify customer
      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.SUPPORT_INTERNAL_NOTE_ADDED,
          aggregateType: 'SUPPORT_TICKET',
          aggregateId: ticketId,
          aggregateVersion: ticket.version,
          correlationId,
          actorId: actor.userId,
          actorType: 'USER',
          payload: { referenceCode: ticket.referenceCode, internalOnly: true },
        }),
        tx
      );

      await audit.record(
        {
          actorUserId: actor.userId,
          actorRoles: actor.roles,
          action: 'support.internal_note_added',
          entityType: 'SUPPORT_TICKET',
          entityId: ticketId,
          requestId: correlationId,
          outcome: 'SUCCESS',
        },
        tx
      );

      return note;
    });
  },

    async assignTicket(actor: AuthActorContext, ticketId: string, input: { assignedStaffId: string; reason?: string }, requestId?: string): Promise<SupportTicketRecord> {
    assertPermission(actor, PERMISSIONS.SUPPORT_TICKET_ASSIGN);
    assertInternalMfa(actor);
    const correlationId = requestId || crypto.randomUUID();

    return uow.runInTransaction(async (tx) => {
      const ticket = await repo.findTicketById(ticketId, tx);
      if (!ticket) throw NotFoundError('Support ticket not found');

      const nextStatus: TicketStatus =
        ticket.status === 'OPEN' || ticket.status === 'REOPENED' ? 'ASSIGNED' : ticket.status;
      if (nextStatus !== ticket.status) {
        assertTicketTransition(ticket.status, nextStatus);
      }

      const updated = await repo.updateTicketState(
        {
          ticketId,
          expectedVersion: ticket.version,
          status: nextStatus,
          assignedStaffId: input.assignedStaffId,
          reason: input.reason ?? 'Ticket assigned to support staff',
          actorUserId: actor.userId,
          recordHistory: true,
        },
        tx
      );
      if (!updated) throw ConflictError('Ticket was modified concurrently; refresh and retry');

      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.SUPPORT_TICKET_ASSIGNED,
          aggregateType: 'SUPPORT_TICKET',
          aggregateId: ticketId,
          aggregateVersion: updated.version,
          correlationId,
          actorId: actor.userId,
          actorType: 'USER',
          payload: { referenceCode: updated.referenceCode, assignedStaffId: input.assignedStaffId },
        }),
        tx
      );

      if (updated.assignedStaffUserId) {
        await outbox.enqueue(
          buildOutboxEvent({
            eventType: OUTBOX_EVENT_TYPES.NOTIFICATION_REQUESTED,
            aggregateType: 'SUPPORT_TICKET',
            aggregateId: ticketId,
            aggregateVersion: updated.version,
            correlationId,
            actorType: 'SYSTEM',
            payload: {
              channel: 'IN_APP',
              templateKey: 'TICKET_CREATED',
              recipientUserId: updated.assignedStaffUserId,
              title: `Ticket Assigned: ${updated.referenceCode}`,
              message: `Assigned support ticket "${updated.subject}" (${updated.priority}).`,
              actionUrl: `/staff/support/${ticketId}`,
            },
          }),
          tx
        );
      }

      await audit.record(
        {
          actorUserId: actor.userId,
          actorRoles: actor.roles,
          action: 'support.ticket_assigned',
          entityType: 'SUPPORT_TICKET',
          entityId: ticketId,
          requestId: correlationId,
          reason: input.reason ?? 'Assigned',
          outcome: 'SUCCESS',
        },
        tx
      );

      return updated;
    });
  },

    async escalateTicket(actor: AuthActorContext, ticketId: string, reason: string, requestId?: string): Promise<SupportTicketRecord> {
    assertPermission(actor, PERMISSIONS.SUPPORT_TICKET_ESCALATE);
    assertInternalMfa(actor);
    const correlationId = requestId || crypto.randomUUID();

    return uow.runInTransaction(async (tx) => {
      const ticket = await repo.findTicketById(ticketId, tx);
      if (!ticket) throw NotFoundError('Support ticket not found');
      await assertStaffTicketWriteAccess(actor, ticket, tx);
      assertTicketTransition(ticket.status, 'ESCALATED');

      const updated = await repo.updateTicketState(
        {
          ticketId,
          expectedVersion: ticket.version,
          status: 'ESCALATED',
          reason: reason.trim(),
          slaPausedAt: null,
          actorUserId: actor.userId,
          recordHistory: true,
        },
        tx
      );
      if (!updated) throw ConflictError('Ticket was modified concurrently; refresh and retry');

      await audit.record(
        {
          actorUserId: actor.userId,
          actorRoles: actor.roles,
          action: 'support.ticket_escalated',
          entityType: 'SUPPORT_TICKET',
          entityId: ticketId,
          requestId: correlationId,
          reason: reason.trim(),
          outcome: 'SUCCESS',
        },
        tx
      );

      return updated;
    });
  },

    async transitionTicket(actor: AuthActorContext, ticketId: string, input: { toStatus: TicketStatus; reason: string }, requestId?: string): Promise<SupportTicketRecord> {
    assertPermission(actor, PERMISSIONS.SUPPORT_TICKET_TRANSITION);
    assertInternalMfa(actor);
    const correlationId = requestId || crypto.randomUUID();

    return uow.runInTransaction(async (tx) => {
      const ticket = await repo.findTicketById(ticketId, tx);
      if (!ticket) throw NotFoundError('Support ticket not found');
      assertTicketTransition(ticket.status, input.toStatus);

      const now = new Date();
      const updated = await repo.updateTicketState(
        {
          ticketId,
          expectedVersion: ticket.version,
          status: input.toStatus,
          reason: input.reason.trim(),
          resolutionReason: input.toStatus === 'RESOLVED' ? input.reason.trim() : ticket.resolutionReason,
          slaDueAt: ticket.status === 'WAITING_FOR_CUSTOMER' ? resumeSlaDue(ticket, now) : undefined,
          slaPausedAt: input.toStatus === 'WAITING_FOR_CUSTOMER' ? now : null,
          resolvedAt: input.toStatus === 'RESOLVED' ? now : ticket.resolvedAt ? new Date(ticket.resolvedAt) : null,
          closedAt: input.toStatus === 'CLOSED' ? now : null,
          actorUserId: actor.userId,
          recordHistory: true,
        },
        tx
      );
      if (!updated) throw ConflictError('Ticket modified concurrently; refresh and retry');

      if (input.toStatus === 'RESOLVED') {
        await outbox.enqueue(
          buildOutboxEvent({
            eventType: OUTBOX_EVENT_TYPES.SUPPORT_TICKET_RESOLVED,
            aggregateType: 'SUPPORT_TICKET',
            aggregateId: ticketId,
            aggregateVersion: updated.version,
            correlationId,
            actorId: actor.userId,
            actorType: 'USER',
            payload: { referenceCode: updated.referenceCode },
          }),
          tx
        );
      }

      await audit.record(
        {
          actorUserId: actor.userId,
          actorRoles: actor.roles,
          action: 'support.ticket_transitioned',
          entityType: 'SUPPORT_TICKET',
          entityId: ticketId,
          requestId: correlationId,
          reason: input.reason.trim(),
          diffSummary: { from: ticket.status, to: input.toStatus },
          outcome: 'SUCCESS',
        },
        tx
      );

      return updated;
    });
  },

    async reopenCustomerTicket(actor: AuthActorContext, ticketId: string, reason: string, requestId?: string): Promise<SupportTicketRecord> {
    assertPermission(actor, PERMISSIONS.SUPPORT_TICKET_REPLY);
    const correlationId = requestId || crypto.randomUUID();

    return uow.runInTransaction(async (tx) => {
      const customer = await repo.findCustomerIdByUserId(actor.userId, tx);
      const ticket = await repo.findTicketById(ticketId, tx);
      if (!ticket) throw NotFoundError('Support ticket not found');
      if (!customer || ticket.customerId !== customer.customerId) {
        throw ForbiddenError('Cannot reopen another customer support ticket');
      }
      assertTicketTransition(ticket.status, 'REOPENED');

      const updated = await repo.updateTicketState(
        {
          ticketId,
          expectedVersion: ticket.version,
          status: 'REOPENED',
          reason: reason.trim(),
          slaDueAt: computeSlaDue(ticket.priority),
          slaPausedAt: null,
          slaBreached: false,
          actorUserId: actor.userId,
          recordHistory: true,
        },
        tx
      );
      if (!updated) throw ConflictError('Ticket modified concurrently; refresh and retry');

      await repo.addMessage(
        {
          ticketId,
          senderUserId: actor.userId,
          senderRole: 'CUSTOMER',
          messageType: 'CUSTOMER_VISIBLE',
          body: `Ticket reopened by customer: ${reason.trim()}`,
        },
        tx
      );

      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.SUPPORT_TICKET_REOPENED,
          aggregateType: 'SUPPORT_TICKET',
          aggregateId: ticketId,
          aggregateVersion: updated.version,
          correlationId,
          actorId: actor.userId,
          actorType: 'USER',
          payload: { referenceCode: updated.referenceCode },
        }),
        tx
      );

      return updated;
    });
  },

    async runSlaSweep(): Promise<{ breachedCount: number }> {
    const correlationId = crypto.randomUUID();
    const breached = await uow.runInTransaction(async (tx) => {
      const list = await repo.markAndFindSlaBreaches(new Date(), tx);
      for (const ticket of list) {
        await audit.record(
          {
            actorUserId: null,
            actorRoles: ['SYSTEM'],
            action: 'support.sla_breached',
            entityType: 'SUPPORT_TICKET',
            entityId: ticket.id,
            requestId: correlationId,
            reason: `SLA deadline passed (${ticket.slaDueAt})`,
            outcome: 'SUCCESS',
          },
          tx
        );
      }
      return list;
    });
    return { breachedCount: breached.length };
  },
  };
}
