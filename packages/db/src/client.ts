import crypto from 'node:crypto';
import { PrismaClient, Prisma } from '@prisma/client';
import { REFERENCE_PREFIXES } from '@utkarsh/contracts';
import type { TransactionContext, UnitOfWork } from '@utkarsh/domain';

export { PrismaClient, Prisma };
export type PrismaTransactionClient = Prisma.TransactionClient;
export type PrismaExecutor = PrismaClient | PrismaTransactionClient;

export interface PrismaTransactionContext extends TransactionContext {
  readonly tx: PrismaTransactionClient;
}

export function createPrismaClient(databaseUrl?: string): PrismaClient {
  return new PrismaClient({
    ...(databaseUrl ? { datasources: { db: { url: databaseUrl } } } : {}),
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });
}

export async function checkDbHealth(
  prisma: PrismaClient
): Promise<{ ok: boolean; latencyMs: number }> {
  const start = Date.now();
  await prisma.$queryRaw`SELECT 1`;
  return { ok: true, latencyMs: Date.now() - start };
}

export function getPrismaExecutor(
  prisma: PrismaClient,
  tx?: TransactionContext
): PrismaExecutor {
  if (tx && 'tx' in tx) {
    return (tx as PrismaTransactionContext).tx;
  }
  return prisma;
}

const REFERENCE_SEQUENCE_CONFIG = {
  LEAD: {
    sequence: 'seq_lead_ref',
    prefix: REFERENCE_PREFIXES.LEAD,
    istYear: true,
  },
  APPLICATION: {
    sequence: 'seq_application_ref',
    prefix: REFERENCE_PREFIXES.APPLICATION,
    istYear: true,
  },
  TICKET: {
    sequence: 'seq_ticket_ref',
    prefix: REFERENCE_PREFIXES.TICKET,
    istYear: false,
  },
  PAYMENT: {
    sequence: 'seq_payment_ref',
    prefix: REFERENCE_PREFIXES.PAYMENT,
    istYear: false,
  },
  RECEIPT: {
    sequence: 'seq_receipt_ref',
    prefix: REFERENCE_PREFIXES.RECEIPT,
    istYear: false,
  },
  PRIVACY: {
    sequence: 'seq_privacy_ref',
    prefix: REFERENCE_PREFIXES.PRIVACY,
    istYear: false,
  },
} as const;

export type ReferenceEntityKind = keyof typeof REFERENCE_SEQUENCE_CONFIG;

export async function generateNextReferenceCode(
  executor: PrismaExecutor,
  kind: ReferenceEntityKind
): Promise<string> {
  const cfg = REFERENCE_SEQUENCE_CONFIG[kind];
  const rows = cfg.istYear
    ? await executor.$queryRaw<Array<{ ref: string }>>(
        Prisma.sql`SELECT ${cfg.prefix} || EXTRACT(YEAR FROM (NOW() AT TIME ZONE 'Asia/Kolkata'))::int || '-' || LPAD(nextval(${cfg.sequence})::text, 6, '0') AS ref`
      )
    : await executor.$queryRaw<Array<{ ref: string }>>(
        Prisma.sql`SELECT ${cfg.prefix} || TO_CHAR(NOW() AT TIME ZONE 'UTC', 'YYYY') || '-' || LPAD(nextval(${cfg.sequence})::text, 6, '0') AS ref`
      );
  return rows[0]!.ref;
}

export type PrismaUnitOfWork = UnitOfWork;

export function PrismaUnitOfWork(
  prisma: PrismaClient
): UnitOfWork {
  return {
    async runInTransaction<T>(fn: (tx: TransactionContext) => Promise<T>): Promise<T> {
    return prisma.$transaction(
      async (txClient) => {
        const txContext: PrismaTransactionContext = {
          id: crypto.randomUUID(),
          tx: txClient,
        };
        return fn(txContext);
      },
      {
        maxWait: 5_000,
        timeout: 15_000,
      }
    );
  },
  };
}
