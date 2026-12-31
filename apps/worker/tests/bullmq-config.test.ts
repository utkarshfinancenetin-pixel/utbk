import { describe, expect, it } from 'vitest';
import {
  QUEUE_NAMES,
  buildJobOptions,
  buildWorkerOptions,
  parseRedisConnection,
} from '../src/queues/config.js';

describe('BullMQ queue & worker config', () => {
  it('parses redis:// and rediss:// URLs accurately', () => {
    const plain = parseRedisConnection('redis://localhost:56379/2');
    expect(plain).toMatchObject({
      host: 'localhost',
      port: 56379,
      db: 2,
      maxRetriesPerRequest: null,
    });

    const tls = parseRedisConnection('rediss://default:secret@redis.example.com:6380');
    expect(tls).toMatchObject({
      host: 'redis.example.com',
      port: 6380,
      username: 'default',
      password: 'secret',
      tls: {},
    });
  });

  it('builds retryable job options and rate-limited worker options', () => {
    const jobOpts = buildJobOptions('msg-evt-1', 1500);
    expect(jobOpts.jobId).toBe('msg-evt-1');
    expect(jobOpts.delay).toBe(1500);
    expect(jobOpts.attempts).toBe(3);
    expect(jobOpts.backoff).toEqual({ type: 'exponential', delay: 5000 });

    const workerOpts = buildWorkerOptions({ host: 'localhost', port: 6379 }, 3, 250);
    expect(workerOpts.concurrency).toBe(3);
    expect(workerOpts.limiter).toEqual({ max: 250, duration: 1000 });
    expect(QUEUE_NAMES.OUTGOING_MESSAGE).toBe('utkarsh-outgoing-message-queue');
  });
});
