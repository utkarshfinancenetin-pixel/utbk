import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createPrismaClient, type PrismaClient } from './client.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_MIGRATIONS_DIR = path.resolve(__dirname, '../migrations');

export interface MigrationResult {
  applied: string[];
  skipped: string[];
}

/**
 * Splits a PostgreSQL migration script into individual top-level statements while
 * preserving single-quoted strings, double-quoted identifiers, comments, and dollar-quoted blocks.
 */
export function splitSqlStatements(sql: string): string[] {
  const statements: string[] = [];
  let current = '';
  let i = 0;
  let inSingleQuote = false;
  let inDoubleQuote = false;
  let inLineComment = false;
  let blockCommentDepth = 0;
  let dollarTag: string | null = null;

  while (i < sql.length) {
    const ch = sql[i]!;
    const next = sql[i + 1];

    if (inLineComment) {
      current += ch;
      if (ch === '\n') inLineComment = false;
      i += 1;
      continue;
    }

    if (blockCommentDepth > 0) {
      current += ch;
      if (ch === '/' && next === '*') {
        blockCommentDepth += 1;
        current += next;
        i += 2;
        continue;
      }
      if (ch === '*' && next === '/') {
        blockCommentDepth -= 1;
        current += next;
        i += 2;
        continue;
      }
      i += 1;
      continue;
    }

    if (dollarTag !== null) {
      if (sql.startsWith(dollarTag, i)) {
        current += dollarTag;
        i += dollarTag.length;
        dollarTag = null;
        continue;
      }
      current += ch;
      i += 1;
      continue;
    }

    if (inSingleQuote) {
      current += ch;
      if (ch === "'" && next === "'") {
        current += next;
        i += 2;
        continue;
      }
      if (ch === "'") inSingleQuote = false;
      i += 1;
      continue;
    }

    if (inDoubleQuote) {
      current += ch;
      if (ch === '"' && next === '"') {
        current += next;
        i += 2;
        continue;
      }
      if (ch === '"') inDoubleQuote = false;
      i += 1;
      continue;
    }

    if (ch === '-' && next === '-') {
      inLineComment = true;
      current += '--';
      i += 2;
      continue;
    }

    if (ch === '/' && next === '*') {
      blockCommentDepth = 1;
      current += '/*';
      i += 2;
      continue;
    }

    if (ch === "'") {
      inSingleQuote = true;
      current += ch;
      i += 1;
      continue;
    }

    if (ch === '"') {
      inDoubleQuote = true;
      current += ch;
      i += 1;
      continue;
    }

    if (ch === '$') {
      const rest = sql.slice(i);
      const match = rest.match(/^\$[A-Za-z0-9_]*\$/);
      if (match) {
        dollarTag = match[0];
        current += dollarTag;
        i += dollarTag.length;
        continue;
      }
    }

    if (ch === ';') {
      const trimmed = current.trim();
      const withoutComments = trimmed
        .replace(/--[^\n]*(\n|$)/g, '')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .trim();
      if (withoutComments.length > 0) {
        statements.push(trimmed);
      }
      current = '';
      i += 1;
      continue;
    }

    current += ch;
    i += 1;
  }

  const trailing = current.trim();
  const trailingWithoutComments = trailing
    .replace(/--[^\n]*(\n|$)/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .trim();
  if (trailingWithoutComments.length > 0) {
    statements.push(trailing);
  }

  return statements;
}

/**
 * Executes versioned SQL migrations (`0001`..`000N`) entirely through PrismaClient
 * using PostgreSQL transaction advisory locking and SHA-256 checksum verification.
 */
export async function runMigrations(
  prismaOrDatabaseUrl: PrismaClient | string,
  migrationsDir: string = DEFAULT_MIGRATIONS_DIR
): Promise<MigrationResult> {
  const ownsClient = typeof prismaOrDatabaseUrl === 'string';
  const prisma = ownsClient
    ? createPrismaClient(prismaOrDatabaseUrl)
    : prismaOrDatabaseUrl;
  const applied: string[] = [];
  const skipped: string[] = [];

  try {
    const entries = await fs.readdir(migrationsDir);
    const sqlFiles = entries.filter((f) => f.endsWith('.sql')).sort();

    await prisma.$transaction(
      async (tx) => {
        await tx.$executeRawUnsafe('SELECT pg_advisory_xact_lock(88421001)');
        await tx.$executeRawUnsafe(`
          CREATE TABLE IF NOT EXISTS schema_migrations (
            version TEXT PRIMARY KEY,
            checksum TEXT NOT NULL,
            applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          )
        `);

        const existingRows = await tx.$queryRawUnsafe<Array<{ version: string; checksum: string }>>(
          'SELECT version, checksum FROM schema_migrations'
        );
        const existingMap = new Map(existingRows.map((r) => [r.version, r.checksum]));

        for (const file of sqlFiles) {
          const fullPath = path.join(migrationsDir, file);
          const sql = await fs.readFile(fullPath, 'utf8');
          const checksum = crypto.createHash('sha256').update(sql).digest('hex');
          const prevChecksum = existingMap.get(file);

          if (prevChecksum) {
            if (prevChecksum !== checksum) {
              throw new Error(`Migration checksum mismatch for ${file}`);
            }
            skipped.push(file);
            continue;
          }

          for (const statement of splitSqlStatements(sql)) {
            await tx.$executeRawUnsafe(statement);
          }

          await tx.$executeRawUnsafe(
            'INSERT INTO schema_migrations (version, checksum) VALUES ($1, $2)',
            file,
            checksum
          );
          applied.push(file);
        }
      },
      { maxWait: 15_000, timeout: 120_000 }
    );
  } finally {
    if (ownsClient) {
      await prisma.$disconnect();
    }
  }

  return { applied, skipped };
}
