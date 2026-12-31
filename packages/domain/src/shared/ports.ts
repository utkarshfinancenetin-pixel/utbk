export interface TransactionContext {
  readonly id: string;
}

export interface UnitOfWork {
  runInTransaction<T>(fn: (tx: TransactionContext) => Promise<T>): Promise<T>;
}

export interface OutboxPort {
  enqueue(event: unknown, tx?: TransactionContext, idempotencyKey?: string): Promise<void>;
}

export interface AuditLogEntryInput {
  actorUserId: string | null;
  actorRoles: string[];
  action: string;
  scope?: string | null;
  entityType: string;
  entityId?: string | null;
  requestId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  reason?: string | null;
  diffSummary?: Record<string, unknown> | null;
  outcome: 'SUCCESS' | 'DENIED' | 'ERROR';
}

export interface AuditRepositoryPort {
  record(entry: AuditLogEntryInput, tx?: TransactionContext): Promise<void>;
}
