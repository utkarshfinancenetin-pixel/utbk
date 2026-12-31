#!/usr/bin/env node
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function loadEnvDefaults() {
  const envPath = path.join(ROOT_DIR, '.env');
  const fileEnv = {};
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIdx = line.indexOf('=');
      if (eqIdx === -1) continue;
      const key = line.slice(0, eqIdx).trim();
      let val = line.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      fileEnv[key] = val;
    }
  }
  return {
    databaseUrl:
      process.env.DATABASE_URL ||
      fileEnv.DATABASE_URL ||
      'postgresql://utkarsh:utkarsh_dev_pw@localhost:55432/utkarsh_finance',
    redisUrl:
      process.env.REDIS_URL ||
      fileEnv.REDIS_URL ||
      'redis://localhost:56379',
    webPort: Number(process.env.WEB_PORT || fileEnv.WEB_PORT || 5173),
    staffPort: Number(process.env.STAFF_PORT || fileEnv.STAFF_PORT || 5174),
    adminPort: Number(process.env.ADMIN_PORT || fileEnv.ADMIN_PORT || 5175),
    appPort: Number(process.env.APP_PORT || fileEnv.APP_PORT || 4000),
    mailpitUiPort: Number(
      process.env.MAILPIT_UI_PORT || fileEnv.MAILPIT_UI_PORT || 18025
    ),
  };
}

function parseHostPort(rawUrl, defaultPort) {
  try {
    const parsed = new URL(rawUrl);
    return {
      host: parsed.hostname || 'localhost',
      port: Number(parsed.port || defaultPort),
    };
  } catch {
    return { host: 'localhost', port: defaultPort };
  }
}

function checkTcp(host, port, timeoutMs = 1500) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    let settled = false;
    const done = (ok) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });
}

async function waitForTcp(label, host, port, retries = 30) {
  for (let i = 0; i < retries; i += 1) {
    if (await checkTcp(host, port, 1000)) {
      return true;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`${label} did not become reachable at ${host}:${port} within ${retries}s`);
}

function runStep(cmd, args, extraEnv = {}) {
  const result = spawnSync(cmd, args, {
    cwd: ROOT_DIR,
    stdio: 'inherit',
    env: { ...process.env, ...extraEnv },
  });
  if (result.status !== 0) {
    throw new Error(`Command failed (${result.status}): ${cmd} ${args.join(' ')}`);
  }
}

async function ensureInfrastructure(pgEndpoint, redisEndpoint) {
  const [pgUp, redisUp] = await Promise.all([
    checkTcp(pgEndpoint.host, pgEndpoint.port),
    checkTcp(redisEndpoint.host, redisEndpoint.port),
  ]);

  if (pgUp && redisUp) {
    console.log(
      `[dev] Postgres (${pgEndpoint.host}:${pgEndpoint.port}) & Redis (${redisEndpoint.host}:${redisEndpoint.port}) already reachable.`
    );
    return;
  }

  console.log('[dev] Starting Docker infrastructure (Postgres, Redis, Mailpit)...');
  runStep('docker', ['compose', '-f', 'infra/compose/docker-compose.yml', 'up', '-d']);

  await Promise.all([
    waitForTcp('PostgreSQL', pgEndpoint.host, pgEndpoint.port, 30),
    waitForTcp('Redis', redisEndpoint.host, redisEndpoint.port, 30),
  ]);
  console.log('[dev] Infrastructure is healthy.');
}

async function main() {
  const cfg = loadEnvDefaults();
  const pgEndpoint = parseHostPort(cfg.databaseUrl, 55432);
  const redisEndpoint = parseHostPort(cfg.redisUrl, 56379);
  const turboBin = path.join(ROOT_DIR, 'node_modules/.bin/turbo');

  await ensureInfrastructure(pgEndpoint, redisEndpoint);

  console.log('[dev] Generating Prisma Client & building workspace packages...');
  runStep(turboBin, ['run', 'build', '--filter=./packages/*'], {
    DATABASE_URL: cfg.databaseUrl,
  });

  console.log('[dev] Applying database migrations...');
  runStep('pnpm', ['--filter', '@utkarsh/db', 'migrate'], {
    DATABASE_URL: cfg.databaseUrl,
  });

  console.log(
    `\n[dev] Starting full stack:\n` +
      `  • Web & Customer: http://localhost:${cfg.webPort}\n` +
      `  • Staff Portal:   http://localhost:${cfg.staffPort}\n` +
      `  • Admin Portal:   http://localhost:${cfg.adminPort}\n` +
      `  • API Server:     http://localhost:${cfg.appPort}/api/v1\n` +
      `  • Mailpit UI:     http://localhost:${cfg.mailpitUiPort}\n` +
      `  • Worker:         Outbox relay & SLA sweeper\n`
  );

  const child = spawn(turboBin, ['run', 'dev', '--parallel'], {
    cwd: ROOT_DIR,
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: cfg.databaseUrl, REDIS_URL: cfg.redisUrl },
  });

  const forwardSignal = (signal) => {
    if (!child.killed) {
      child.kill(signal);
    }
  };
  process.on('SIGINT', () => forwardSignal('SIGINT'));
  process.on('SIGTERM', () => forwardSignal('SIGTERM'));

  child.on('exit', (code, signal) => {
    if (signal) {
      process.kill(process.pid, signal);
      return;
    }
    process.exit(code ?? 0);
  });
}

main().catch((err) => {
  console.error(`\n[dev] Failed to start project: ${err instanceof Error ? err.message : err}`);
  process.exit(1);
});
