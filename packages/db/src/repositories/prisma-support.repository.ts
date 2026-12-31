import type { TicketStatus } from "@utkarsh/contracts";
type TicketPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";
import type {
  SupportRepositoryPort,
  SupportTicketDetail,
  SupportTicketRecord,
  TransactionContext,
} from '@utkarsh/domain';
import { Prisma, type PrismaClient, getPrismaExecutor } from '../client.js';

function mapTicketStatusToDb(
  s: TicketStatus
): 'OPEN' | 'IN_PROGRESS' | 'WAITING_FOR_CUSTOMER' | 'ESCALATED' | 'RESOLVED' | 'CLOSED' {
  if (s === 'ASSIGNED' || s === 'REOPENED') return 'IN_PROGRESS';
  return s;
}

function mapTicketRow(
  r: {
    id: string;
    ref: string;
    userId: string | null;
    applicationId: string | null;
    assignedStaffId: string | null;
    category: string;
    subject: string;
    priority: TicketPriority;
    status: TicketStatus;
    slaDueAt: Date | null;
    createdAt: Date;
  },
  extra?: { customerName?: string; customerEmail?: string | null; applicationRef?: string | null; assignedStaffName?: string | null }
): SupportTicketRecord {
  return {
    id: r.id,
    referenceCode: r.ref,
    customerId: r.userId,
    customerName: extra?.customerName ?? 'Applicant',
    customerEmail: extra?.customerEmail ?? null,
    publicContactName: extra?.customerName ?? 'Applicant',
    publicContactEmailMasked: extra?.customerEmail ?? null,
    publicContactPhoneMasked: null,
    applicationId: r.applicationId,
    applicationReferenceCode: extra?.applicationRef ?? null,
    assignedStaffId: r.assignedStaffId,
    assignedStaffUserId: r.assignedStaffId,
    assignedStaffName: extra?.assignedStaffName ?? null,
    assignedTeamId: null,
    category: r.category,
    subject: r.subject,
    priority: r.priority,
    status: r.status,
    slaDueAt: r.slaDueAt ? r.slaDueAt.toISOString() : new Date().toISOString(),
    slaPausedAt: null,
    slaBreached: Boolean(r.slaDueAt && r.slaDueAt < new Date() && !['RESOLVED', 'CLOSED'].includes(r.status)),
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.createdAt.toISOString(),
    version: 1,
  } as unknown as SupportTicketRecord;
}

export type PrismaSupportRepository = SupportRepositoryPort;

export function PrismaSupportRepository(prisma: PrismaClient): SupportRepositoryPort {
  return ({
    async findCustomerIdByUserId(userId: string, tx?: TransactionContext) {
      const db = getPrismaExecutor(prisma, tx);
      const u = await db.user.findUnique({ where: { id: userId }, select: { id: true, fullName: true, email: true, mobile: true, language: true } });
      if (!u) return null;
      return {
        customerId: u.id,
        fullName: u.fullName,
        email: u.email,
        mobileE164: u.mobile,
        preferredLanguage: u.language,
      };
    },

    async findStaffIdByUserId(userId: string, tx?: TransactionContext): Promise<string | null> {
      const db = getPrismaExecutor(prisma, tx);
      const s = await db.staffProfile.findUnique({ where: { userId }, select: { userId: true } });
      return s?.userId ?? null;
    },

    async findSupportTeamId(): Promise<string | null> {
      return 'SUPPORT';
    },

    async checkApplicationOwnership(
      applicationId: string,
      customerId: string,
      tx?: TransactionContext
    ): Promise<boolean> {
      const db = getPrismaExecutor(prisma, tx);
      const app = await db.application.findFirst({
        where: { id: applicationId, userId: customerId },
        select: { id: true },
      });
      return Boolean(app);
    },

    async createTicket(
      input: {
        customerId?: string | null;
        customerName: string;
        customerEmail?: string | null;
        applicationId?: string | null;
        assignedTeamId?: string | null;
        category: string;
        subject: string;
        message: string;
        priority: TicketPriority;
        slaDueAt: Date;
        senderUserId?: string | null;
        senderRole: string;
      },
      tx: TransactionContext
    ): Promise<SupportTicketRecord> {
      const db = getPrismaExecutor(prisma, tx);
      const ref = `UTK-TKT-${new Date().getUTCFullYear()}-${String(Date.now()).slice(-6)}`;
      const created = await db.supportTicket.create({
        data: {
          ref,
          userId: input.customerId ?? null,
          applicationId: input.applicationId ?? null,
          category: input.category,
          subject: input.subject,
          priority: input.priority,
          status: 'OPEN',
          slaDueAt: input.slaDueAt,
        },
      });
      await db.ticketMessage.create({
        data: {
          ticketId: created.id,
          senderId: input.senderUserId ?? null,
          visibility: 'CUSTOMER',
          body: input.message,
        },
      });
      return mapTicketRow(created, {
        customerName: input.customerName,
        customerEmail: input.customerEmail ?? null,
      });
    },

    async findTicketById(ticketId: string, tx?: TransactionContext): Promise<SupportTicketRecord | null> {
      const db = getPrismaExecutor(prisma, tx);
      const r = await db.supportTicket.findUnique({ where: { id: ticketId } });
      return r ? mapTicketRow(r) : null;
    },

    async getTicketDetail(
      ticketId: string,
      includeInternal: boolean,
      tx?: TransactionContext
    ): Promise<SupportTicketDetail | null> {
      const db = getPrismaExecutor(prisma, tx);
      const ticket = await db.supportTicket.findUnique({ where: { id: ticketId } });
      if (!ticket) return null;

      const messages = await db.ticketMessage.findMany({
        where: {
          ticketId,
          ...(includeInternal ? {} : { visibility: 'CUSTOMER' }),
        },
        orderBy: { createdAt: 'asc' },
      });

      const user = ticket.userId
        ? await db.user.findUnique({
            where: { id: ticket.userId },
            select: { fullName: true, email: true },
          })
        : null;

      return {
        ...mapTicketRow(ticket, {
          customerName: user?.fullName ?? 'Applicant',
          customerEmail: user?.email ?? null,
        }),
        messages: messages.map((m) => ({
          id: m.id,
          ticketId: m.ticketId,
          senderUserId: m.senderId,
          senderName: null,
          senderRole: m.visibility === 'INTERNAL' ? 'STAFF' : 'CUSTOMER',
          messageType: m.visibility === 'INTERNAL' ? 'INTERNAL_NOTE' : 'CUSTOMER_VISIBLE',
          body: m.body,
          createdAt: m.createdAt.toISOString(),
        })),
      } as any;
    },

    async listTickets(filter: {
      customerId?: string;
      assignedStaffId?: string;
      status?: TicketStatus;
      limit: number;
      offset: number;
    }): Promise<{ items: SupportTicketRecord[]; total: number }> {
      const where: Prisma.SupportTicketWhereInput = {
        ...(filter.customerId ? { userId: filter.customerId } : {}),
        ...(filter.assignedStaffId ? { assignedStaffId: filter.assignedStaffId } : {}),
        ...(filter.status ? { status: mapTicketStatusToDb(filter.status) } : {}),
      };
      const [total, rows] = await Promise.all([
        prisma.supportTicket.count({ where }),
        prisma.supportTicket.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          take: filter.limit,
          skip: filter.offset,
        }),
      ]);
      return { total, items: rows.map((r) => mapTicketRow(r)) };
    },

    async addMessage(
      input: {
        ticketId: string;
        senderUserId?: string | null;
        senderRole: string;
        messageType: 'CUSTOMER_VISIBLE' | 'INTERNAL_NOTE';
        body: string;
      },
      tx: TransactionContext
    ) {
      const db = getPrismaExecutor(prisma, tx);
      const created = await db.ticketMessage.create({
        data: {
          ticketId: input.ticketId,
          senderId: input.senderUserId ?? null,
          visibility: input.messageType === 'INTERNAL_NOTE' ? 'INTERNAL' : 'CUSTOMER',
          body: input.body,
        },
      });
      return {
        id: created.id,
        ticketId: created.ticketId,
        senderUserId: created.senderId,
        senderName: null,
        senderRole: input.senderRole,
        messageType: input.messageType,
        body: created.body,
        createdAt: created.createdAt.toISOString(),
      };
    },

    async updateTicketState(
      input: {
        ticketId: string;
        expectedVersion: number;
        status: TicketStatus;
        assignedStaffId?: string | null;
        priority?: TicketPriority;
        resolutionSummary?: string | null;
        actorUserId?: string | null;
        reason?: string | null;
      },
      tx: TransactionContext
    ): Promise<SupportTicketRecord | null> {
      const db = getPrismaExecutor(prisma, tx);
      const updated = await db.supportTicket.update({
        where: { id: input.ticketId },
        data: {
          status: mapTicketStatusToDb(input.status),
          ...(input.assignedStaffId !== undefined ? { assignedStaffId: input.assignedStaffId } : {}),
          ...(input.priority !== undefined ? { priority: input.priority } : {}),
        },
      });
      await db.entityEvent.create({
        data: {
          entityType: 'TICKET',
          entityId: input.ticketId,
          eventKind: 'STATUS',
          visibility: 'INTERNAL',
          actorId: input.actorUserId ?? null,
          message: input.reason ?? input.resolutionSummary ?? null,
          meta: { toStatus: input.status } as Prisma.InputJsonValue,
        },
      });
      return mapTicketRow(updated);
    },

    async markAndFindSlaBreaches(now: Date, tx: TransactionContext): Promise<SupportTicketRecord[]> {
      const db = getPrismaExecutor(prisma, tx);
      const breached = await db.supportTicket.findMany({
        where: {
          status: { in: ['OPEN', 'IN_PROGRESS'] },
          slaDueAt: { lt: now },
        },
      });
      return breached.map((r) => mapTicketRow(r));
    },
  } as any) as SupportRepositoryPort;
}
