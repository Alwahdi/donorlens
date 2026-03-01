import Bull from 'bull';
import { env } from '../env.js';
import { logger } from '../observability/logger.js';

const defaultOptions: Bull.QueueOptions = {
  redis: env.REDIS_URL || 'redis://localhost:6379',
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
    removeOnComplete: 100,
    removeOnFail: false,
  },
};

export const queues = {
  ai: new Bull('ai', defaultOptions),
  emails: new Bull('emails', defaultOptions),
  analytics: new Bull('analytics', defaultOptions),
  reports: new Bull('reports', defaultOptions),
  webhooks: new Bull('webhooks', defaultOptions),
  workflows: new Bull('workflows', defaultOptions),
};

// Monitor all queues
Object.entries(queues).forEach(([name, queue]) => {
  queue.on('completed', (job) => {
    logger.debug({ queueName: name, jobId: job.id }, 'Job completed');
  });

  queue.on('failed', (job, err) => {
    const isFinalFailure = job && job.attemptsMade >= (job.opts?.attempts ?? 3);
    if (isFinalFailure) {
      logger.error(
        { queueName: name, jobId: job.id, type: job.data?.type, to: job.data?.payload?.to, attempts: job.attemptsMade, error: err, tag: 'FINAL_FAILURE' },
        'Job permanently failed after all retries'
      );
    } else {
      logger.warn({ queueName: name, jobId: job?.id, attempt: job?.attemptsMade, error: err }, 'Job failed, will retry');
    }
  });

  queue.on('stalled', (job) => {
    logger.warn({ queueName: name, jobId: job.id }, 'Job stalled');
  });
});

export async function closeQueues(): Promise<void> {
  await Promise.all(Object.values(queues).map((q) => q.close()));
}
