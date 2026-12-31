import { Worker, type ConnectionOptions, type Job } from 'bullmq';
import type { Logger } from 'pino';
import type { LeasedOutboxRow } from '@utkarsh/db';
import type { OutboxEventHandler } from '../handlers/index.js';
import { QUEUE_NAMES, buildWorkerOptions } from '../queues/config.js';

export interface LeadEventsWorkerDeps {
  connection: ConnectionOptions;
  logger: Logger;
  handler: OutboxEventHandler;
  concurrency?: number;
}

export function createLeadEventsWorker(
  deps: LeadEventsWorkerDeps
): Worker<LeasedOutboxRow> {
  const worker = new Worker<LeasedOutboxRow>(
    QUEUE_NAMES.LEAD_EVENTS,
    async (job: Job<LeasedOutboxRow>) => {
      deps.logger.info(
        { jobId: job.id, eventId: job.data.eventId, attempt: job.attemptsMade + 1 },
        'Processing lead event job'
      );
      await deps.handler(job.data);
    },
    buildWorkerOptions(deps.connection, deps.concurrency ?? 2)
  );

  worker.on('completed', (job) => {
    deps.logger.info(
      { jobId: job.id, eventId: job.data.eventId },
      'Lead event job completed'
    );
  });

  worker.on('failed', (job, err) => {
    deps.logger.error(
      { jobId: job?.id, eventId: job?.data.eventId, attemptsMade: job?.attemptsMade, err },
      'Lead event job failed'
    );
  });

  worker.on('error', (err) => {
    deps.logger.error({ err }, 'Lead events worker internal error');
  });

  return worker;
}
