import type { TransactionContext } from '@utkarsh/domain';
import { Prisma, type PrismaClient, getPrismaExecutor } from '../client.js';

export type PrismaIdempotencyRepository = ReturnType<typeof PrismaIdempotencyRepository>;

export function PrismaIdempotencyRepository(prisma: PrismaClient) {
  return {
    async find(
      scope: string,
      idempotencyKey: string,
      tx?: TransactionContext
    ): Promise<{
      requestHash: string;
      responseStatus: number;
      responseBody: unknown;
    } | null> {
      const db = getPrismaExecutor(prisma, tx);
      const row = await db.systemConfig.findUnique({
        where: { category_key: { category: 'IDEMPOTENCY', key: `${scope}:${idempotencyKey}` } },
        select: { value: true },
      });
      if (!row?.value || typeof row.value !== 'object') return null;
      const val = row.value as {
        requestHash?: string;
        responseStatus?: number;
        responseBody?: unknown;
        expiresAt?: string;
      };
      if (val.expiresAt && new Date(val.expiresAt) <= new Date()) return null;
      return {
        requestHash: val.requestHash ?? '',
        responseStatus: val.responseStatus ?? 200,
        responseBody: val.responseBody ?? null,
      };
    },

    async save(
      params: {
        scope: string;
        idempotencyKey: string;
        requestHash: string;
        responseStatus: number;
        responseBody: unknown;
        ttlHours?: number;
      },
      tx?: TransactionContext
    ): Promise<void> {
      const db = getPrismaExecutor(prisma, tx);
      const ttlHours = params.ttlHours ?? 24;
      const key = `${params.scope}:${params.idempotencyKey}`;
      await db.systemConfig.upsert({
        where: { category_key: { category: 'IDEMPOTENCY', key } },
        create: {
          category: 'IDEMPOTENCY',
          key,
          isEnabled: true,
          value: {
            requestHash: params.requestHash,
            responseStatus: params.responseStatus,
            responseBody: params.responseBody,
            expiresAt: new Date(Date.now() + ttlHours * 60 * 60 * 1000).toISOString(),
          } as Prisma.InputJsonValue,
        },
        update: {},
      });
    },
  };
}
