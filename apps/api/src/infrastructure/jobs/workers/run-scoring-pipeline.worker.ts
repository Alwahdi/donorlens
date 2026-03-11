import { Job } from 'bull';
import { queues } from '../queues.js';
import { db } from '../../database/kysely.js';
import { logger } from '../../observability/logger.js';

queues.ai.process('run-scoring-pipeline', async (_job: Job) => {
  const { runScoringPipeline } = await import('../../../modules/ai-intelligence/scoring/index.js');

  const orgs = await db.selectFrom('organizations').select('id').execute();

  let totalScored = 0;
  let failed = 0;

  for (const org of orgs) {
    try {
      const result = await runScoringPipeline(org.id);
      totalScored += result.donorsScored + result.campaignsPredicted;
    } catch (err) {
      failed++;
      logger.error({ err, organizationId: org.id }, 'Scoring pipeline failed for organization');
    }
  }

  logger.info({ orgCount: orgs.length, totalScored, failed }, 'Nightly scoring pipeline completed');
});
