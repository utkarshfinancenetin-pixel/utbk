import {
  DEFAULT_TIMEZONE,
  OUTBOX_EVENT_TYPES,
  PERMISSIONS,
  getLocalBusinessDate,
  type LeadStatus,
  type TaskDto,
  type TaskStatus,
} from '@utkarsh/contracts';
import { BadInputError, ForbiddenError, NotFoundError } from '../../shared/errors.js';
import { assertInternalMfa, assertPermission, hasPermission, type AuthActorContext } from '../../shared/rbac.js';
import { assertLeadTransition, buildOutboxEvent } from '../../shared/state-machines.js';
import type { AuditRepositoryPort, UnitOfWork } from '../../shared/ports.js';
import type { OutboxStorePort } from '../identity/identity.ports.js';
import type { LeadRepositoryPort } from '../leads/leads.ports.js';
import type { NotificationsRepositoryPort, TasksRepositoryPort } from './tasks.ports.js';

export type TasksAndStaffOpsService = ReturnType<typeof TasksAndStaffOpsService>;

export function TasksAndStaffOpsService(
  uow: UnitOfWork,
  tasksRepo: TasksRepositoryPort,
  leadsRepo: LeadRepositoryPort,
  notificationsRepo: NotificationsRepositoryPort,
  outbox: OutboxStorePort,
  audit: AuditRepositoryPort
) {
  return {
    async getStaffDashboard(actor: AuthActorContext) {
    assertInternalMfa(actor);
    if (!actor.staffProfileId) {
      throw ForbiddenError('Staff profile is required');
    }
    const localDate = getLocalBusinessDate(new Date(), DEFAULT_TIMEZONE);
    const [kpis, tasks, notifications] = await Promise.all([
      tasksRepo.getStaffDashboardKpis(actor.staffProfileId, localDate),
      tasksRepo.listTasks({ assignedToStaffId: actor.staffProfileId, limit: 15, offset: 0 }),
      notificationsRepo.listForUser(actor.userId, 10, 0),
    ]);
    return { kpis, tasks: tasks.items, notifications: notifications.items, unreadNotifications: notifications.unreadCount };
  },

    async logLeadContactAttempt(params: {
    actor: AuthActorContext;
    leadId: string;
    disposition: 'REACHED' | 'NOT_REACHED' | 'CALLBACK_REQUESTED' | 'NOT_INTERESTED' | 'OPT_OUT' | 'WRONG_NUMBER';
    notes?: string;
    nextFollowUpAt?: string | null;
    requestId: string;
  }) {
    assertPermission(params.actor, PERMISSIONS.LEAD_UPDATE_OWN);
    assertInternalMfa(params.actor);

    if (!params.actor.staffProfileId) {
      throw ForbiddenError('Staff profile required');
    }

    return uow.runInTransaction(async (tx) => {
      const lead = await leadsRepo.findById(params.leadId, tx);
      if (!lead) throw NotFoundError('Lead not found');

      if (!hasPermission(params.actor, PERMISSIONS.LEAD_READ_ALL) && lead.assignedStaffId !== params.actor.staffProfileId) {
        throw ForbiddenError('You can only log contact attempts on leads assigned to you');
      }

      if (lead.consentOptOut && params.disposition !== 'OPT_OUT') {
        throw ForbiddenError('Lead opted out of contact; no outbound attempt allowed');
      }

      const nextFollowUp = params.nextFollowUpAt ? new Date(params.nextFollowUpAt) : null;
      const attempt = await tasksRepo.recordLeadContactAttempt(
        {
          leadId: lead.id,
          staffId: params.actor.staffProfileId!,
          disposition: params.disposition,
          notes: params.notes ?? null,
          nextFollowUpAt: nextFollowUp,
        },
        tx
      );

      let targetStatus: LeadStatus = lead.status;
      if (params.disposition === 'REACHED') targetStatus = 'CONTACTED';
      else if (params.disposition === 'CALLBACK_REQUESTED') targetStatus = 'FOLLOW_UP_SCHEDULED';
      else if (params.disposition === 'NOT_REACHED') targetStatus = 'CONTACT_ATTEMPTED';
      else if (params.disposition === 'NOT_INTERESTED') targetStatus = 'CLOSED_NOT_INTERESTED';
      else if (params.disposition === 'OPT_OUT') targetStatus = 'WITHDRAWN';
      else if (params.disposition === 'WRONG_NUMBER') targetStatus = 'UNREACHABLE';

      if (targetStatus !== lead.status) {
        assertLeadTransition(lead.status, targetStatus);
        await leadsRepo.transitionStatus(
          {
            leadId: lead.id,
            expectedVersion: lead.version,
            fromStatus: lead.status,
            toStatus: targetStatus,
            reason: `Disposition: ${params.disposition}`,
            actorUserId: params.actor.userId,
          },
          tx
        );
      }

      if (nextFollowUp) {
        await tasksRepo.createTask(
          {
            taskType: 'FOLLOW_UP',
            priority: 'MEDIUM',
            title: `Follow up with ${lead.fullName} (${lead.referenceCode})`,
            notes: params.notes ?? null,
            leadId: lead.id,
            assignedToStaffId: params.actor.staffProfileId!,
            createdByUserId: params.actor.userId,
            dueAt: nextFollowUp,
          },
          tx
        );
      }

      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.LEAD_CONTACT_UPDATED,
          aggregateType: 'Lead',
          aggregateId: lead.id,
          aggregateVersion: lead.version + 1,
          correlationId: params.requestId,
          actorId: params.actor.userId,
          actorType: 'USER',
          payload: {
            disposition: params.disposition,
            nextStatus: targetStatus,
          },
        }),
        tx
      );

      await audit.record(
        {
          actorUserId: params.actor.userId,
          actorRoles: params.actor.roles,
          action: 'lead.contact_logged',
          entityType: 'Lead',
          entityId: lead.id,
          requestId: params.requestId,
          diffSummary: { disposition: params.disposition, targetStatus },
          outcome: 'SUCCESS',
        },
        tx
      );

      return attempt;
    });
  },

    async createTask(params: {
    actor: AuthActorContext;
    taskType: string;
    priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
    title: string;
    notes?: string;
    leadId?: string | null;
    applicationId?: string | null;
    assignedToStaffId?: string;
    dueAt: string;
    requestId: string;
  }): Promise<TaskDto> {
    assertPermission(params.actor, PERMISSIONS.TASK_WRITE_OWN);
    assertInternalMfa(params.actor);

    const targetStaffId = params.assignedToStaffId || params.actor.staffProfileId;
    if (!targetStaffId) {
      throw BadInputError('Target staff assignee is required');
    }
    if (
      params.assignedToStaffId &&
      params.assignedToStaffId !== params.actor.staffProfileId &&
      !hasPermission(params.actor, PERMISSIONS.TASK_MANAGE_ALL)
    ) {
      throw ForbiddenError('Cannot assign tasks to other staff without management permission');
    }

    return uow.runInTransaction(async (tx) => {
      const task = await tasksRepo.createTask(
        {
          taskType: params.taskType,
          priority: params.priority,
          title: params.title,
          notes: params.notes ?? null,
          leadId: params.leadId ?? null,
          applicationId: params.applicationId ?? null,
          assignedToStaffId: targetStaffId,
          createdByUserId: params.actor.userId,
          dueAt: new Date(params.dueAt),
        },
        tx
      );

      await outbox.enqueue(
        buildOutboxEvent({
          eventType: OUTBOX_EVENT_TYPES.TASK_CREATED,
          aggregateType: 'Task',
          aggregateId: task.id,
          aggregateVersion: 1,
          correlationId: params.requestId,
          actorId: params.actor.userId,
          actorType: 'USER',
          payload: { taskType: task.taskType, assignedStaffId: task.assignedStaffId },
        }),
        tx
      );

      return task;
    });
  },

    async updateTask(params: {
    actor: AuthActorContext;
    taskId: string;
    patch: {
      status?: TaskStatus;
      dueAt?: string;
      notes?: string;
      completionNotes?: string;
      assignedToStaffId?: string;
    };
    requestId: string;
  }): Promise<TaskDto> {
    assertPermission(params.actor, PERMISSIONS.TASK_WRITE_OWN);
    assertInternalMfa(params.actor);

    return uow.runInTransaction(async (tx) => {
      const existing = await tasksRepo.findTaskById(params.taskId, tx);
      if (!existing) throw NotFoundError('Task not found');

      const canManageAll = hasPermission(params.actor, PERMISSIONS.TASK_MANAGE_ALL);
      if (!canManageAll && existing.assignedStaffId !== params.actor.staffProfileId) {
        throw ForbiddenError('You can only update your own tasks');
      }

      const updated = await tasksRepo.updateTask(
        params.taskId,
        {
          status: params.patch.status,
          dueAt: params.patch.dueAt ? new Date(params.patch.dueAt) : undefined,
          notes: params.patch.notes,
          completionNotes: params.patch.completionNotes,
          assignedToStaffId: canManageAll ? params.patch.assignedToStaffId : undefined,
          incrementReschedule: Boolean(params.patch.dueAt),
        },
        params.actor.userId,
        tx
      );
      if (!updated) throw NotFoundError('Task not found');

      if (params.patch.status === 'COMPLETED') {
        await outbox.enqueue(
          buildOutboxEvent({
            eventType: OUTBOX_EVENT_TYPES.TASK_COMPLETED,
            aggregateType: 'Task',
            aggregateId: updated.id,
            aggregateVersion: 1,
            correlationId: params.requestId,
            actorId: params.actor.userId,
            actorType: 'USER',
            payload: { leadId: updated.leadId },
          }),
          tx
        );
      }

      return updated;
    });
  },

    async listTasks(actor: AuthActorContext, filter: { status?: TaskStatus; overdueOnly?: boolean; limit: number; offset: number }) {
    assertInternalMfa(actor);
    const canAll = hasPermission(actor, PERMISSIONS.TASK_READ_ALL);
    if (!canAll && !hasPermission(actor, PERMISSIONS.TASK_READ_OWN)) {
      throw ForbiddenError('Not permitted to read tasks');
    }
    return tasksRepo.listTasks({
      ...filter,
      ...(!canAll ? { assignedToStaffId: actor.staffProfileId ?? '00000000-0000-0000-0000-000000000000' } : {}),
    });
  },

    async listNotifications(actor: AuthActorContext, limit = 25, offset = 0) {
    return notificationsRepo.listForUser(actor.userId, limit, offset);
  },

    async markNotificationRead(actor: AuthActorContext, notificationId: string) {
    return notificationsRepo.markRead(actor.userId, notificationId);
  },

    async markAllNotificationsRead(actor: AuthActorContext) {
    return notificationsRepo.markAllRead(actor.userId);
  },
  };
}
