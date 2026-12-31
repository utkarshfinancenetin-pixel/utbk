import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Redis } from 'ioredis';
import { pino } from 'pino';
import { loadServerConfig } from '@utkarsh/config';
import {
  PrismaOutboxRepository,
  checkDbHealth,
  createPrismaClient,
} from '@utkarsh/db';
import { WORKER_TIMING } from './constants.js';
import { OutboxProcessor, runOutboxRelayCycle } from './outbox-relay.js';
import { createWorkerQueues, parseRedisConnection } from './queues/index.js';
import { createWorkerRegistry } from './workers/index.js';

export * from './constants.js';
export * from './outbox-relay.js';
export * from './queues/index.js';
export * from './workers/index.js';

async function main() {
  const config = loadServerConfig();
  const logger = pino({
    level: config.nodeEnv === 'production' ? 'info' : 'debug',
    redact: ['*.otp', '*.password', '*.token', '*.secret', 'ephemeralOtpRef'],
  });
  const prisma = createPrismaClient(config.databaseUrl);
  const redis = new Redis(config.redisUrl, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
  });

  await checkDbHealth(prisma);
  await redis.ping();

  const workerId = `${os.hostname()}-${process.pid}`;
  const outboxRepo = PrismaOutboxRepository(prisma);
  const processor = OutboxProcessor({ prisma, config, logger });

  const bullConnection = parseRedisConnection(config.redisUrl);
  const queues = createWorkerQueues(bullConnection);
  await queues.waitUntilReady();
  await queues.scheduleRepeatableJobs(WORKER_TIMING.SLA_SWEEP_INTERVAL_MS);

  const workerRegistry = createWorkerRegistry({
    connection: bullConnection,
    logger,
    processor,
  });
  workerRegistry.start();

  logger.info({
    msg: 'utkarsh-worker outbox relay + BullMQ queues active',
    workerId,
    timezone: config.appTimezone,
    providers: {
      sms: config.sms.provider,
      email: config.email.provider,
      whatsapp: config.whatsapp.provider,
    },
  });

  let stopping = false;
  let timer: NodeJS.Timeout | null = null;

  const tick = async () => {
    if (stopping) return;
    try {
      await runOutboxRelayCycle(prisma, processor, workerId, logger, {
        outboxRepo,
        queues,
      });
    } catch (err) {
      logger.error({ err }, 'Outbox relay tick error');
    } finally {
      if (!stopping) {
        timer = setTimeout(() => void tick(), WORKER_TIMING.RELAY_POLL_INTERVAL_MS);
      }
    }
  };

  void tick();

  const shutdown = async (signal: string) => {
    if (stopping) return;
    stopping = true;
    if (timer) clearTimeout(timer);
    logger.info({ msg: 'shutting down worker', signal });
    await workerRegistry.stop().catch(() => {});
    await queues.closeAll().catch(() => {});
    await redis.quit().catch(() => {});
    await prisma.$disconnect().catch(() => {});
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

const isEntryPoint =
  Boolean(process.argv[1]) &&
  path.resolve(fileURLToPath(import.meta.url)) === path.resolve(process.argv[1]!);

if (isEntryPoint) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
