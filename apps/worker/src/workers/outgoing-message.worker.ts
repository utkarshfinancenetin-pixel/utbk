import { Worker, type ConnectionOptions, type Job } from 'bullmq';
import type { Logger } from 'pino';
import type { LeasedOutboxRow } from '@utkarsh/db';
import type { OutboxEventHandler } from '../handlers/index.js';
import { QUEUE_NAMES, buildWorkerOptions } from '../queues/config.js';

export interface OutgoingMessageWorkerDeps {
  connection: ConnectionOptions;
  logger: Logger;
  handler: OutboxEventHandler;
  concurrency?: number;
}

export function createOutgoingMessageWorker(
  deps: OutgoingMessageWorkerDeps
): Worker<LeasedOutboxRow> {
  const worker = new Worker<LeasedOutboxRow>(
    QUEUE_NAMES.OUTGOING_MESSAGE,
    async (job: Job<LeasedOutboxRow>) => {
      deps.logger.info(
        { jobId: job.id, eventId: job.data.eventId, attempt: job.attemptsMade + 1 },
        'Processing outgoing message job'
      );
      await deps.handler(job.data);
    },
    buildWorkerOptions(deps.connection, deps.concurrency ?? 3)
  );

  worker.on('completed', (job) => {
    deps.logger.info(
      { jobId: job.id, eventId: job.data.eventId },
      'Outgoing message job completed'
    );
  });

  worker.on('failed', (job, err) => {
    const maxAttempts = job?.opts?.attempts ?? 1;
    const exhausted = Boolean(job && job.attemptsMade >= maxAttempts);
    deps.logger.error(
      { jobId: job?.id, eventId: job?.data.eventId, attemptsMade: job?.attemptsMade, exhausted, err },
      exhausted ? 'Outgoing message job exhausted all retries' : 'Outgoing message job failed'
    );
  });

  worker.on('error', (err) => {
    deps.logger.error({ err }, 'Outgoing message worker internal error');
  });

  return worker;
}
