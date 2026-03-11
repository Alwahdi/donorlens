import { Job } from 'bull';
import { queues } from '../queues.js';
import { db } from '../../database/kysely.js';
import { logger } from '../../observability/logger.js';

queues.analytics.process('build-relationships', async (_job: Job) => {
  const { buildRelationships } =
    await import('../../../modules/ai-intelligence/relationship-builder.js');

  const orgs = await db.selectFrom('organizations').select('id').execute();

  let succeeded = 0;
  let failed = 0;

  for (const org of orgs) {
    try {
      await buildRelationships(org.id);
      succeeded++;
    } catch (err) {
      failed++;
      logger.error(
        { err, organizationId: org.id },
        'Relationship building failed for organization'
      );
    }
  }

  logger.info(
    { orgCount: orgs.length, succeeded, failed },
    'Nightly relationship building completed'
  );
});
