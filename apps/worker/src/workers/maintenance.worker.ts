import { Worker, type ConnectionOptions, type Job } from 'bullmq';
import type { Logger } from 'pino';
import type { MaintenanceJobData } from '../queues/index.js';
import { JOB_NAMES, QUEUE_NAMES, buildWorkerOptions } from '../queues/config.js';

export interface MaintenanceWorkerDeps {
  connection: ConnectionOptions;
  logger: Logger;
  runSlaSweep: () => Promise<number>;
}

export function createMaintenanceWorker(
  deps: MaintenanceWorkerDeps
): Worker<MaintenanceJobData> {
  const worker = new Worker<MaintenanceJobData>(
    QUEUE_NAMES.MAINTENANCE,
    async (job: Job<MaintenanceJobData>) => {
      if (job.name === JOB_NAMES.RUN_SLA_SWEEP) {
        const breachedCount = await deps.runSlaSweep();
        deps.logger.info({ jobId: job.id, breachedCount }, 'SLA sweep completed');
      }
    },
    buildWorkerOptions(deps.connection, 1, 10)
  );

  worker.on('failed', (job, err) => {
    deps.logger.error({ jobId: job?.id, name: job?.name, err }, 'Maintenance job failed');
  });

  worker.on('error', (err) => {
    deps.logger.error({ err }, 'Maintenance worker internal error');
  });

  return worker;
}
