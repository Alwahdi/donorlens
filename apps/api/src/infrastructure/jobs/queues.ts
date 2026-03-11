import Bull from 'bull';
import { env } from '../env.js';
import { logger } from '../observability/logger.js';

const redisUrl = env.REDIS_URL;

/* eslint-disable no-unused-vars */
type NoopQueue = {
  add(...args: any[]): Promise<any>;
  process(...args: any[]): void;
  getRepeatableJobs(): Promise<any[]>;
  removeRepeatableByKey(key: string): Promise<void>;
  close(): Promise<void>;
  on(...args: any[]): any;
};
/* eslint-enable no-unused-vars */

function createNoopQueue(name: string): NoopQueue {
  return {
    add: async () => ({ id: `noop-${name}` }),
    process: () => {},
    getRepeatableJobs: async () => [],
    removeRepeatableByKey: async () => {},
    close: async () => {},
    on: () => {},
  };
}

function createQueue(name: string): Bull.Queue | NoopQueue {
  if (!redisUrl) return createNoopQueue(name);

  const queue = new Bull(name, {
    redis: redisUrl,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: 100,
      removeOnFail: false,
    },
  });

  queue.on('completed', (job) => {
    logger.debug({ queueName: name, jobId: job.id }, 'Job completed');
  });

  queue.on('failed', (job, err) => {
    const errorInfo =
      err instanceof Error ? { message: err.message, stack: err.stack } : { message: String(err) };
    const isFinalFailure = job && job.attemptsMade >= (job.opts?.attempts ?? 3);
    if (isFinalFailure) {
      logger.error(
        {
          queueName: name,
          jobId: job.id,
          type: job.data?.type,
          to: job.data?.payload?.to,
          attempts: job.attemptsMade,
          error: errorInfo,
          tag: 'FINAL_FAILURE',
        },
        'Job permanently failed after all retries'
      );
    } else {
      logger.warn(
        { queueName: name, jobId: job?.id, attempt: job?.attemptsMade, error: errorInfo },
        'Job failed, will retry'
      );
    }
  });

  queue.on('stalled', (job) => {
    logger.warn({ queueName: name, jobId: job.id }, 'Job stalled');
  });

  return queue;
}

export const queues = {
  ai: createQueue('ai'),
  emails: createQueue('emails'),
  analytics: createQueue('analytics'),
  reports: createQueue('reports'),
  webhooks: createQueue('webhooks'),
  workflows: createQueue('workflows'),
  'workflow-steps': createQueue('workflow-steps'),
};

if (!redisUrl) {
  logger.warn('REDIS_URL not set — job queues disabled (using no-op stubs)');
}

export async function closeQueues(): Promise<void> {
  await Promise.all(Object.values(queues).map((q) => q.close()));
}
