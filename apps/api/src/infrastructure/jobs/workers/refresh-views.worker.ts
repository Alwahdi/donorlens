import { sql } from 'kysely';
import { queues } from '../queues.js';
import { db } from '../../database/kysely.js';
import { logger } from '../../observability/logger.js';

// Register a repeatable nightly job to refresh reporting materialized views
queues.analytics.add('refresh-reporting-views', {}, {
  repeat: { cron: '0 2 * * *' },
  jobId: 'nightly-reporting-mv-refresh',
} as any);

queues.analytics.process('refresh-reporting-views', 1, async () => {
  logger.info('Refreshing reporting materialized views...');
  await sql`SELECT refresh_reporting_views()`.execute(db);
  logger.info('Reporting materialized views refreshed successfully');
});
