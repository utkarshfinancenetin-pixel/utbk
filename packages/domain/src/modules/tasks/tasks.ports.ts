import type { NotificationDto, TaskDto, TaskStatus } from '@utkarsh/contracts';
import type { TransactionContext } from '../../shared/ports.js';

export interface TasksRepositoryPort {
  getStaffDashboardKpis(staffId: string, localBusinessDate: string): Promise<{
    assignedToday: number;
    contactedCount: number;
    pendingFollowUps: number;
    dueOrOverdueTasks: number;
    activeAssignedLeads: number;
    openTicketsCount: number;
  }>;
  createTask(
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
  ): Promise<TaskDto>;
  findTaskById(taskId: string, tx?: TransactionContext): Promise<TaskDto | null>;
  updateTask(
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
  ): Promise<TaskDto | null>;
  listTasks(filter: {
    assignedToStaffId?: string;
    status?: TaskStatus;
    overdueOnly?: boolean;
    limit: number;
    offset: number;
  }): Promise<{ items: TaskDto[]; total: number }>;
  recordLeadContactAttempt(
    input: {
      leadId: string;
      staffId: string;
      disposition: 'REACHED' | 'NOT_REACHED' | 'CALLBACK_REQUESTED' | 'NOT_INTERESTED' | 'OPT_OUT' | 'WRONG_NUMBER';
      notes?: string | null;
      nextFollowUpAt?: Date | null;
    },
    tx: TransactionContext
  ): Promise<{ id: string }>;
}

export interface NotificationsRepositoryPort {
  listForUser(userId: string, limit: number, offset: number): Promise<{ items: NotificationDto[]; unreadCount: number; total: number }>;
  markRead(userId: string, notificationId: string): Promise<boolean>;
  markAllRead(userId: string): Promise<number>;
}
