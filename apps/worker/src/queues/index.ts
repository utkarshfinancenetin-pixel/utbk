import { Queue, type ConnectionOptions } from 'bullmq';
import type { LeasedOutboxRow } from '@utkarsh/db';
import {
  JOB_NAMES,
  QUEUE_NAMES,
  buildJobOptions,
  buildQueueOptions,
} from './config.js';

export interface MaintenanceJobData {
  triggeredAt: string;
}

export type WorkerQueues = ReturnType<typeof createWorkerQueues>;

export function createWorkerQueues(connection: ConnectionOptions) {
  const opts = buildQueueOptions(connection);

  const outgoingMessageQueue = new Queue<LeasedOutboxRow>(
    QUEUE_NAMES.OUTGOING_MESSAGE,
    opts
  );
  const leadEventsQueue = new Queue<LeasedOutboxRow>(
    QUEUE_NAMES.LEAD_EVENTS,
    opts
  );
  const maintenanceQueue = new Queue<MaintenanceJobData>(
    QUEUE_NAMES.MAINTENANCE,
    opts
  );

  async function waitUntilReady(): Promise<void> {
    await Promise.all([
      outgoingMessageQueue.waitUntilReady(),
      leadEventsQueue.waitUntilReady(),
      maintenanceQueue.waitUntilReady(),
    ]);
  }

  async function scheduleRepeatableJobs(slaIntervalMs: number): Promise<void> {
    await maintenanceQueue.upsertJobScheduler(
      JOB_NAMES.RUN_SLA_SWEEP,
      { every: slaIntervalMs },
      {
        name: JOB_NAMES.RUN_SLA_SWEEP,
        data: { triggeredAt: new Date().toISOString() },
      }
    );
  }

  async function enqueueOutgoingMessage(
    event: LeasedOutboxRow,
    delayMs?: number
  ): Promise<void> {
    await outgoingMessageQueue.add(
      JOB_NAMES.SEND_NOTIFICATION,
      event,
      buildJobOptions(`msg-${event.eventId}`, delayMs)
    );
  }

  async function enqueueLeadEvent(event: LeasedOutboxRow): Promise<void> {
    await leadEventsQueue.add(
      JOB_NAMES.PROCESS_LEAD_CREATED,
      event,
      buildJobOptions(`lead-${event.eventId}`)
    );
  }

  async function closeAll(): Promise<void> {
    await Promise.all([
      outgoingMessageQueue.close(),
      leadEventsQueue.close(),
      maintenanceQueue.close(),
    ]);
  }

  return {
    outgoingMessageQueue,
    leadEventsQueue,
    maintenanceQueue,
    waitUntilReady,
    scheduleRepeatableJobs,
    enqueueOutgoingMessage,
    enqueueLeadEvent,
    closeAll,
  };
}

export * from './config.js';
