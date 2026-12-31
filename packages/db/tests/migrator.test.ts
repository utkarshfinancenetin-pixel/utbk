import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, vi } from 'vitest';
import { PrismaUnitOfWork } from '../src/client.js';
import { splitSqlStatements } from '../src/migrator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('@utkarsh/db Prisma unit-of-work and migration splitter', () => {
  it('commits on success and propagates failure on rollback via Prisma $transaction', async () => {
    const events: string[] = [];
    const fakeTxClient = { $queryRaw: vi.fn() };
    const fakePrisma = {
      $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
        events.push('BEGIN');
        try {
          const result = await fn(fakeTxClient);
          events.push('COMMIT');
          return result;
        } catch (err) {
          events.push('ROLLBACK');
          throw err;
        }
      },
    } as never;

    const uow = PrismaUnitOfWork(fakePrisma);
    const okResult = await uow.runInTransaction(async (tx) => {
      expect(tx.id).toBeTruthy();
      return 'ok';
    });
    expect(okResult).toBe('ok');
    expect(events).toEqual(['BEGIN', 'COMMIT']);

    events.length = 0;
    await expect(
      uow.runInTransaction(async () => {
        throw new Error('boom');
      })
    ).rejects.toThrow('boom');
    expect(events).toEqual(['BEGIN', 'ROLLBACK']);
  });

  it('splits PostgreSQL strings, comments and multi-statement SQL migrations cleanly', async () => {
    const sample = `
      -- Leading comment
      CREATE TABLE foo (id INT, note TEXT DEFAULT 'hello;world');
      /* block; comment */
      INSERT INTO foo (id, note) VALUES (1, 'it''s;fine');
    `;
    const parts = splitSqlStatements(sample);
    expect(parts).toHaveLength(2);
    expect(parts[0]).toContain("'hello;world'");
    expect(parts[1]).toContain("'it''s;fine'");

    const migrationsDir = path.resolve(__dirname, '../migrations');
    const files = (await fs.readdir(migrationsDir)).filter((f) => f.endsWith('.sql')).sort();
    expect(files.length).toBeGreaterThanOrEqual(2);
    for (const file of files) {
      const sql = await fs.readFile(path.join(migrationsDir, file), 'utf8');
      const statements = splitSqlStatements(sql);
      expect(statements.length).toBeGreaterThan(0);
    }
  });
});
