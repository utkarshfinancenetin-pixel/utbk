import type { TicketStatus } from '@utkarsh/contracts';
import type { TransactionContext } from '../../shared/ports.js';

export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type TicketMessageType = 'CUSTOMER_VISIBLE' | 'INTERNAL_NOTE';

export interface SupportTicketRecord {
  id: string;
  referenceCode: string;
  customerId: string | null;
  customerName: string | null;
  customerEmail: string | null;
  publicContactName: string | null;
  publicContactEmailMasked: string | null;
  publicContactPhoneMasked: string | null;
  applicationId: string | null;
  applicationReferenceCode: string | null;
  category: string;
  subject: string;
  status: TicketStatus;
  priority: TicketPriority;
  assignedStaffId: string | null;
  assignedStaffUserId: string | null;
  assignedStaffName: string | null;
  assignedTeamId: string | null;
  slaDueAt: string | null;
  slaPausedAt: string | null;
  slaBreached: boolean;
  resolutionReason: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
}

export interface TicketMessageRecord {
  id: string;
  ticketId: string;
  senderUserId: string | null;
  senderName: string | null;
  senderRole: string;
  messageType: TicketMessageType;
  body: string;
  createdAt: string;
}

export interface TicketStatusHistoryRecord {
  id: string;
  ticketId: string;
  fromStatus: string | null;
  toStatus: string;
  reason: string | null;
  actorUserId: string | null;
  createdAt: string;
}

export interface SupportTicketDetail extends SupportTicketRecord {
  messages: TicketMessageRecord[];
  statusHistory: TicketStatusHistoryRecord[];
}

export interface SupportRepositoryPort {
  findCustomerIdByUserId(userId: string, tx?: TransactionContext): Promise<{
    customerId: string;
    fullName: string;
    email: string | null;
    mobileE164: string | null;
    preferredLanguage: string;
  } | null>;
  findStaffIdByUserId(userId: string, tx?: TransactionContext): Promise<string | null>;
  findSupportTeamId(tx?: TransactionContext): Promise<string | null>;
  checkApplicationOwnership(applicationId: string, customerId: string, tx?: TransactionContext): Promise<boolean>;
  createTicket(
    input: {
      customerId?: string | null;
      publicContactName?: string | null;
      publicContactEmail?: string | null;
      publicContactPhone?: string | null;
      applicationId?: string | null;
      category: string;
      subject: string;
      priority: TicketPriority;
      assignedTeamId?: string | null;
      slaDueAt: Date;
    },
    tx: TransactionContext
  ): Promise<SupportTicketRecord>;
  findTicketById(ticketId: string, tx?: TransactionContext): Promise<SupportTicketRecord | null>;
  getTicketDetail(
    ticketId: string,
    includeInternal: boolean,
    tx?: TransactionContext
  ): Promise<SupportTicketDetail | null>;
  listTickets(filter: {
    customerId?: string;
    assignedStaffId?: string;
    status?: TicketStatus;
    priority?: TicketPriority;
    slaBreachedOnly?: boolean;
    search?: string;
    limit: number;
    offset: number;
  }): Promise<{ items: SupportTicketRecord[]; total: number }>;
  addMessage(
    input: {
      ticketId: string;
      senderUserId?: string | null;
      senderRole: string;
      messageType: TicketMessageType;
      body: string;
    },
    tx: TransactionContext
  ): Promise<TicketMessageRecord>;
  updateTicketState(
    input: {
      ticketId: string;
      expectedVersion: number;
      status: TicketStatus;
      reason?: string | null;
      resolutionReason?: string | null;
      assignedStaffId?: string | null;
      assignedTeamId?: string | null;
      slaDueAt?: Date | null;
      slaPausedAt?: Date | null;
      slaBreached?: boolean;
      resolvedAt?: Date | null;
      closedAt?: Date | null;
      actorUserId?: string | null;
      recordHistory?: boolean;
    },
    tx: TransactionContext
  ): Promise<SupportTicketRecord | null>;
  markAndFindSlaBreaches(now: Date, tx: TransactionContext): Promise<SupportTicketRecord[]>;
}
