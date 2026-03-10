/**
 * Outbox Poller Worker
 *
 * Periodically polls the `domain_events_outbox` table for unprocessed entries
 * and dispatches them to the in-memory event bus. This ensures financial events
 * written transactionally to the outbox are eventually processed even after
 * a server restart.
 *
 * Runs as a repeatable Bull job every 5 seconds.
 */

import { queues } from '../queues.js';
import { processOutbox } from '../../events/durable-bus.js';
import { db } from '../../database/kysely.js';
import { logger } from '../../observability/logger.js';

const POLL_INTERVAL_MS = 5_000;
const BATCH_SIZE = 50;

// Register the repeatable job
queues.workflows.add(
  'outbox-poller',
  {},
  {
    repeat: { every: POLL_INTERVAL_MS },
    removeOnComplete: true,
    removeOnFail: 10,
    jobId: 'outbox-poller-singleton',
  }
);

// Process the job
(queues.workflows as import('bull').Queue).process('outbox-poller', async () => {
  try {
    const processed = await processOutbox(db as never, BATCH_SIZE);
    if (processed > 0) {
      logger.debug({ processed }, 'Outbox poller completed');
    }
  } catch (error) {
    logger.error({ err: error }, 'Outbox poller failed');
    throw error;
  }
});

logger.info('Outbox poller worker registered (5s interval)');
