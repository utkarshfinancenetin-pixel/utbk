import crypto from 'node:crypto';
import type { AuditLogEntryInput, TransactionContext } from '@utkarsh/domain';
import { Prisma, type PrismaClient, getPrismaExecutor } from '../client.js';

export interface AuditLogDto {
  id: string;
  actorUserId: string | null;
  actorName: string | null;
  actorRoles: string[];
  action: string;
  scope: string | null;
  entityType: string;
  entityId: string | null;
  requestId: string | null;
  reason: string | null;
  diffSummary: Record<string, unknown> | null;
  outcome: string;
  createdAt: string;
}

export type PrismaAuditRepository = ReturnType<typeof PrismaAuditRepository>;

export function PrismaAuditRepository(prisma: PrismaClient) {
  return {
    async record(entry: AuditLogEntryInput, tx?: TransactionContext): Promise<void> {
      const db = getPrismaExecutor(prisma, tx);
      await db.entityEvent.create({
        data: {
          entityType: 'AUDIT',
          entityId: entry.entityId && /^[0-9a-f-]{36}$/i.test(entry.entityId)
            ? entry.entityId
            : crypto.randomUUID(),
          eventKind: (entry.action || 'AUDIT').slice(0, 32),
          visibility: 'INTERNAL',
          actorId: entry.actorUserId ?? null,
          message: entry.reason ? entry.reason.slice(0, 240) : null,
          meta: {
            actorRoles: entry.actorRoles ?? [],
            scope: entry.scope ?? null,
            targetEntityType: entry.entityType,
            targetEntityId: entry.entityId ?? null,
            requestId: entry.requestId ?? null,
            ipAddress: entry.ipAddress ?? null,
            userAgent: entry.userAgent ? entry.userAgent.slice(0, 512) : null,
            diffSummary: entry.diffSummary ?? null,
            outcome: entry.outcome,
          } as Prisma.InputJsonValue,
        },
      });
    },

    async listLogs(filter: {
      entityType?: string;
      action?: string;
      outcome?: string;
      limit: number;
      offset: number;
    }): Promise<{ items: AuditLogDto[]; total: number }> {
      const where: Prisma.EntityEventWhereInput = {
        entityType: 'AUDIT',
        ...(filter.action ? { eventKind: filter.action } : {}),
      };

      const [total, rows] = await Promise.all([
        prisma.entityEvent.count({ where }),
        prisma.entityEvent.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          take: filter.limit,
          skip: filter.offset,
        }),
      ]);

      const actorIds = Array.from(
        new Set(rows.map((r) => r.actorId).filter((id): id is string => Boolean(id)))
      );
      const actors =
        actorIds.length > 0
          ? await prisma.user.findMany({
              where: { id: { in: actorIds } },
              select: { id: true, fullName: true },
            })
          : [];
      const actorNameMap = new Map(actors.map((a) => [a.id, a.fullName]));

      const mapped = rows.map((r) => {
        const meta = (r.meta as Record<string, unknown> | null) ?? {};
        return {
          id: r.id,
          actorUserId: r.actorId,
          actorName: r.actorId ? (actorNameMap.get(r.actorId) ?? null) : null,
          actorRoles: Array.isArray(meta.actorRoles) ? (meta.actorRoles as string[]) : [],
          action: r.eventKind,
          scope: typeof meta.scope === 'string' ? meta.scope : null,
          entityType: typeof meta.targetEntityType === 'string' ? meta.targetEntityType : 'SYSTEM',
          entityId: typeof meta.targetEntityId === 'string' ? meta.targetEntityId : null,
          requestId: typeof meta.requestId === 'string' ? meta.requestId : null,
          reason: r.message,
          diffSummary: (meta.diffSummary as Record<string, unknown> | null) ?? null,
          outcome: typeof meta.outcome === 'string' ? meta.outcome : 'SUCCESS',
          createdAt: r.createdAt.toISOString(),
        };
      });

      const items = mapped.filter((m) => {
        if (filter.entityType && m.entityType !== filter.entityType) return false;
        if (filter.outcome && m.outcome !== filter.outcome) return false;
        return true;
      });

      return { total, items };
    },
  };
}
