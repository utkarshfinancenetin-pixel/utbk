import type { TaskDto, TaskStatus } from '@utkarsh/contracts';
import type { TasksRepositoryPort, TransactionContext } from '@utkarsh/domain';
import { Prisma, type PrismaClient, getPrismaExecutor } from '../client.js';

function mapTaskStatusToDb(s: TaskStatus): 'OPEN' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' {
  return s === 'BLOCKED' ? 'IN_PROGRESS' : s;
}

export type PrismaTasksRepository = TasksRepositoryPort;

export function PrismaTasksRepository(prisma: PrismaClient): TasksRepositoryPort {
  async function attachStaffNames(
    rows: Array<{
      id: string;
      assignedStaffId: string;
      entityType: string | null;
      entityId: string | null;
      title: string;
      priority: string;
      status: string;
      dueAt: Date;
      completedAt: Date | null;
      createdAt: Date;
    }>
  ): Promise<TaskDto[]> {
    const ids = Array.from(new Set(rows.map((r) => r.assignedStaffId)));
    const users =
      ids.length > 0
        ? await prisma.user.findMany({
            where: { id: { in: ids } },
            select: { id: true, fullName: true },
          })
        : [];
    const nameMap = new Map(users.map((u) => [u.id, u.fullName]));

    return rows.map((r) => ({
      id: r.id,
      taskType: r.entityType ?? 'FOLLOW_UP',
      status: r.status as TaskStatus,
      priority: r.priority as TaskDto['priority'],
      title: r.title,
      notes: null,
      dueAt: r.dueAt.toISOString(),
      leadId: r.entityType === 'LEAD' ? r.entityId : null,
      applicationId: r.entityType === 'APPLICATION' ? r.entityId : null,
      ticketId: r.entityType === 'TICKET' ? r.entityId : null,
      assignedStaffId: r.assignedStaffId,
      assignedStaffName: nameMap.get(r.assignedStaffId),
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.createdAt.toISOString(),
    }));
  }

  return {
    async getStaffDashboardKpis(staffId: string, localBusinessDate: string) {
      const dueHorizon = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const [profile, contactedEvents, pendingFollowUps, dueOrOverdueTasks, activeAssignedLeads, openTicketsCount] =
        await Promise.all([
          prisma.staffProfile.findUnique({ where: { userId: staffId } }),
          prisma.entityEvent.count({
            where: {
              entityType: 'LEAD',
              eventKind: 'CONTACT_ATTEMPT',
              actorId: staffId,
            },
          }),
          prisma.lead.count({
            where: {
              assignedStaffId: staffId,
              nextFollowUpAt: { not: null },
              status: { in: ['CONTACT_ATTEMPTED', 'CONTACTED', 'FOLLOW_UP_SCHEDULED'] },
            },
          }),
          prisma.task.count({
            where: {
              assignedStaffId: staffId,
              status: { in: ['OPEN', 'IN_PROGRESS'] },
              dueAt: { lte: dueHorizon },
            },
          }),
          prisma.lead.count({
            where: {
              assignedStaffId: staffId,
              status: { notIn: ['CONVERTED', 'CLOSED_NOT_INTERESTED', 'UNREACHABLE', 'WITHDRAWN'] },
            },
          }),
          prisma.supportTicket.count({
            where: {
              assignedStaffId: staffId,
              status: { notIn: ['RESOLVED', 'CLOSED'] },
            },
          }),
        ]);

      const isToday =
        profile?.quotaDate && profile.quotaDate.toISOString().slice(0, 10) === localBusinessDate;

      return {
        assignedToday: isToday ? (profile?.assignedToday ?? 0) : 0,
        contactedCount: contactedEvents,
        pendingFollowUps,
        dueOrOverdueTasks,
        activeAssignedLeads,
        openTicketsCount,
      };
    },

    async createTask(
      input: {
        taskType: string;
        priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
        title: string;
        notes?: string | null;
        leadId?: string | null;
        applicationId?: string | null;
        ticketId?: string | null;
        assignedToStaffId: string;
        createdByUserId: string;
        dueAt: Date;
      },
      tx?: TransactionContext
    ): Promise<TaskDto> {
      const db = getPrismaExecutor(prisma, tx);
      const entityType = input.leadId
        ? 'LEAD'
        : input.applicationId
          ? 'APPLICATION'
          : input.ticketId
            ? 'TICKET'
            : input.taskType;
      const entityId = input.leadId ?? input.applicationId ?? input.ticketId ?? null;

      const created = await db.task.create({
        data: {
          assignedStaffId: input.assignedToStaffId,
          entityType,
          entityId,
          title: input.title,
          priority: input.priority,
          status: 'OPEN',
          dueAt: input.dueAt,
        },
      });
      await db.entityEvent.create({
        data: {
          entityType: 'TASK',
          entityId: created.id,
          eventKind: 'CREATED',
          visibility: 'INTERNAL',
          actorId: input.createdByUserId,
          message: input.notes ?? null,
        },
      });
      return (await attachStaffNames([created]))[0]!;
    },

    async findTaskById(taskId: string, tx?: TransactionContext): Promise<TaskDto | null> {
      const db = getPrismaExecutor(prisma, tx);
      const row = await db.task.findUnique({ where: { id: taskId } });
      return row ? (await attachStaffNames([row]))[0]! : null;
    },

    async updateTask(
      taskId: string,
      patch: {
        status?: TaskStatus;
        dueAt?: Date;
        notes?: string;
        completionNotes?: string;
        assignedToStaffId?: string;
        incrementReschedule?: boolean;
      },
      actorUserId: string,
      tx?: TransactionContext
    ): Promise<TaskDto | null> {
      const db = getPrismaExecutor(prisma, tx);
      const res = await db.task.updateMany({
        where: { id: taskId },
        data: {
          ...(patch.status !== undefined
            ? {
                status: mapTaskStatusToDb(patch.status),
                ...(patch.status === 'COMPLETED' ? { completedAt: new Date() } : {}),
              }
            : {}),
          ...(patch.dueAt !== undefined ? { dueAt: patch.dueAt } : {}),
          ...(patch.assignedToStaffId !== undefined
            ? { assignedStaffId: patch.assignedToStaffId }
            : {}),
        },
      });
      if (res.count === 0) return null;

      await db.entityEvent.create({
        data: {
          entityType: 'TASK',
          entityId: taskId,
          eventKind: 'UPDATED',
          visibility: 'INTERNAL',
          actorId: actorUserId,
          message: patch.completionNotes ?? patch.notes ?? null,
          meta: { status: patch.status ?? null } as Prisma.InputJsonValue,
        },
      });

      return this.findTaskById(taskId, tx);
    },

    async listTasks(filter: {
      assignedToStaffId?: string;
      status?: TaskStatus;
      overdueOnly?: boolean;
      limit: number;
      offset: number;
    }): Promise<{ items: TaskDto[]; total: number }> {
      const where: Prisma.TaskWhereInput = {
        ...(filter.assignedToStaffId ? { assignedStaffId: filter.assignedToStaffId } : {}),
        ...(filter.status ? { status: mapTaskStatusToDb(filter.status) } : {}),
        ...(filter.overdueOnly
          ? { status: { in: ['OPEN', 'IN_PROGRESS'] }, dueAt: { lt: new Date() } }
          : {}),
      };

      const [total, rows] = await Promise.all([
        prisma.task.count({ where }),
        prisma.task.findMany({
          where,
          orderBy: { dueAt: 'asc' },
          take: filter.limit,
          skip: filter.offset,
        }),
      ]);

      return { total, items: await attachStaffNames(rows) };
    },

    async recordLeadContactAttempt(
      input: {
        leadId: string;
        staffId: string;
        disposition:
          | 'REACHED'
          | 'NOT_REACHED'
          | 'CALLBACK_REQUESTED'
          | 'NOT_INTERESTED'
          | 'OPT_OUT'
          | 'WRONG_NUMBER';
        notes?: string | null;
        nextFollowUpAt?: Date | null;
      },
      tx: TransactionContext
    ): Promise<{ id: string }> {
      const db = getPrismaExecutor(prisma, tx);
      const ev = await db.entityEvent.create({
        data: {
          entityType: 'LEAD',
          entityId: input.leadId,
          eventKind: 'CONTACT_ATTEMPT',
          visibility: 'INTERNAL',
          actorId: input.staffId,
          message: input.notes ?? null,
          meta: {
            disposition: input.disposition,
            nextFollowUpAt: input.nextFollowUpAt ? input.nextFollowUpAt.toISOString() : null,
          } as Prisma.InputJsonValue,
        },
      });

      await db.lead.update({
        where: { id: input.leadId },
        data: {
          ...(input.nextFollowUpAt ? { nextFollowUpAt: input.nextFollowUpAt } : {}),
          ...(input.disposition === 'OPT_OUT' ? { status: 'WITHDRAWN' } : {}),
        },
      });

      return { id: ev.id };
    },
  };
}
