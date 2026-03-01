import { Job } from 'bull';
import { queues } from '../queues.js';
import { db } from '../../database/kysely.js';
import { logger } from '../../observability/logger.js';

queues.ai.process('generate-insights', async (_job: Job) => {
  const { insightService } = await import('../../../modules/insights/service.js');

  const orgs = await db
    .selectFrom('organizations')
    .select(['id', 'name'])
    .execute();

  let totalGenerated = 0;

  for (const org of orgs) {
    try {
      const result = await insightService.generateInsights(org.id);
      totalGenerated += result.generated;

      if (result.generated > 0) {
        logger.info(
          { organizationId: org.id, generated: result.generated },
          'Insights generated for organization'
        );
      }
    } catch (err) {
      logger.error(
        { err, organizationId: org.id },
        'Failed to generate insights for organization'
      );
    }
  }

  logger.info(
    { orgCount: orgs.length, totalGenerated },
    'Daily insight generation completed'
  );
});
