import { Job } from 'bull';
import { queues } from '../queues.js';
import { db } from '../../database/kysely.js';
import { logger } from '../../observability/logger.js';

queues.ai.process('detect-anomalies', async (_job: Job) => {
  const { detectAnomalies } = await import('../../../modules/ai-intelligence/anomaly-detector.js');

  const orgs = await db.selectFrom('organizations').select('id').execute();

  let totalAlerts = 0;

  for (const org of orgs) {
    try {
      const count = await detectAnomalies(org.id);
      totalAlerts += count;
    } catch (err) {
      logger.error({ err, organizationId: org.id }, 'Anomaly detection failed for organization');
    }
  }

  logger.info({ orgCount: orgs.length, totalAlerts }, 'Anomaly detection completed');
});

queues.ai.process('detect-opportunities', async (_job: Job) => {
  const { detectOpportunities } =
    await import('../../../modules/ai-intelligence/opportunity-detector.js');

  const orgs = await db.selectFrom('organizations').select('id').execute();

  let totalAlerts = 0;

  for (const org of orgs) {
    try {
      const count = await detectOpportunities(org.id);
      totalAlerts += count;
    } catch (err) {
      logger.error(
        { err, organizationId: org.id },
        'Opportunity detection failed for organization'
      );
    }
  }

  logger.info({ orgCount: orgs.length, totalAlerts }, 'Opportunity detection completed');
});

queues.ai.process('clean-expired-alerts', async (_job: Job) => {
  const { cleanExpiredAlerts } = await import('../../../modules/ai-intelligence/alert-service.js');

  const result = await cleanExpiredAlerts();
  logger.info({ deleted: result.deleted }, 'Expired alerts cleanup completed');
});
