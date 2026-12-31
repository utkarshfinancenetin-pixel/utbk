import type { ConnectionOptions } from 'bullmq';
import type { Logger } from 'pino';
import type { OutboxProcessor } from '../outbox-relay.js';
import { createLeadEventsWorker } from './lead-events.worker.js';
import { createMaintenanceWorker } from './maintenance.worker.js';
import { createOutgoingMessageWorker } from './outgoing-message.worker.js';

export interface WorkerRegistryDeps {
  connection: ConnectionOptions;
  logger: Logger;
  processor: OutboxProcessor;
}

export type WorkerRegistry = ReturnType<typeof createWorkerRegistry>;

export function createWorkerRegistry(deps: WorkerRegistryDeps) {
  let outgoingWorker: ReturnType<typeof createOutgoingMessageWorker> | null = null;
  let leadWorker: ReturnType<typeof createLeadEventsWorker> | null = null;
  let maintenanceWorker: ReturnType<typeof createMaintenanceWorker> | null = null;

  function start(): void {
    if (outgoingWorker || leadWorker || maintenanceWorker) return;

    outgoingWorker = createOutgoingMessageWorker({
      connection: deps.connection,
      logger: deps.logger,
      handler: (event) => deps.processor.processOne(event),
    });
    leadWorker = createLeadEventsWorker({
      connection: deps.connection,
      logger: deps.logger,
      handler: (event) => deps.processor.processOne(event),
    });
    maintenanceWorker = createMaintenanceWorker({
      connection: deps.connection,
      logger: deps.logger,
      runSlaSweep: () => deps.processor.runSlaSweep(),
    });

    deps.logger.info('BullMQ workers started (outgoing-message, lead-events, maintenance)');
  }

  async function stop(): Promise<void> {
    await Promise.all([
      outgoingWorker?.close(),
      leadWorker?.close(),
      maintenanceWorker?.close(),
    ]);
    outgoingWorker = null;
    leadWorker = null;
    maintenanceWorker = null;
    deps.logger.info('BullMQ workers stopped');
  }

  return { start, stop };
}

export * from './outgoing-message.worker.js';
export * from './lead-events.worker.js';
export * from './maintenance.worker.js';
