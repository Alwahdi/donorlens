import { Job } from 'bull';
import { queues } from '../queues.js';
import { autoCloseResolvedTickets } from '../../../modules/support/auto-close.js';
import { logger } from '../../observability/logger.js';

queues.emails.process('auto-close-support-tickets', async (_job: Job) => {
  const count = await autoCloseResolvedTickets();
  logger.info({ closedCount: count }, 'Auto-close support tickets job completed');
});
