import type {
  ConnectionOptions,
  JobsOptions,
  QueueOptions,
  WorkerOptions,
} from 'bullmq';

export const QUEUE_NAMES = {
  OUTGOING_MESSAGE: 'utkarsh-outgoing-message-queue',
  LEAD_EVENTS: 'utkarsh-lead-events-queue',
  MAINTENANCE: 'utkarsh-maintenance-queue',
} as const;

export const JOB_NAMES = {
  SEND_NOTIFICATION: 'send-notification',
  PROCESS_LEAD_CREATED: 'process-lead-created',
  RUN_SLA_SWEEP: 'run-sla-sweep',
} as const;

export const QUEUE_RETENTION = {
  REMOVE_ON_COMPLETE: { count: 1000, age: 60 * 60 * 24 * 3 }, // 3 days
  REMOVE_ON_FAIL: { count: 1000, age: 60 * 60 * 24 * 7 }, // 7 days
} as const;

export function parseRedisConnection(redisUrl: string): ConnectionOptions {
  const url = new URL(redisUrl);
  const dbPath = url.pathname.replace('/', '');
  return {
    host: url.hostname,
    port: url.port ? Number.parseInt(url.port, 10) : 6379,
    username: url.username || undefined,
    password: url.password || undefined,
    db: dbPath ? Number.parseInt(dbPath, 10) : 0,
    ...(url.protocol === 'rediss:' ? { tls: {} } : {}),
    maxRetriesPerRequest: null,
  };
}

export function buildJobOptions(jobId?: string, delayMs?: number): JobsOptions {
  return {
    jobId,
    delay: delayMs,
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 5_000,
    },
    removeOnComplete: QUEUE_RETENTION.REMOVE_ON_COMPLETE,
    removeOnFail: QUEUE_RETENTION.REMOVE_ON_FAIL,
  };
}

export function buildQueueOptions(connection: ConnectionOptions): QueueOptions {
  return {
    connection,
    defaultJobOptions: buildJobOptions(),
  };
}

export function buildWorkerOptions(
  connection: ConnectionOptions,
  concurrency: number = 1,
  rateLimitMax: number = 250
): WorkerOptions {
  return {
    connection,
    concurrency,
    removeOnComplete: QUEUE_RETENTION.REMOVE_ON_COMPLETE,
    removeOnFail: QUEUE_RETENTION.REMOVE_ON_FAIL,
    limiter: {
      max: rateLimitMax,
      duration: 1_000,
    },
  };
}
