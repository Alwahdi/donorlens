import { Job } from 'bull';
import { queues } from '../queues.js';
import { db } from '../../database/kysely.js';
import { insightGenerator } from '../../../modules/insights/generator.js';
import { learnPreferences } from '../../../modules/ai-intelligence/preference-learner.js';
import { logger } from '../../observability/logger.js';

queues.emails.process('generate-insights', async (_job: Job) => {
  const orgs = await db.selectFrom('organizations').select(['id']).execute();

  let totalGenerated = 0;

  for (const org of orgs) {
    try {
      const count = await insightGenerator.generateForOrg(org.id);
      totalGenerated += count;

      // Also learn preferences from feedback while we're at it
      await learnPreferences(org.id).catch((err) => {
        logger.warn({ err, organizationId: org.id }, 'Preference learning failed');
      });
    } catch (err) {
      logger.error({ err, organizationId: org.id }, 'Insight generation failed for org');
    }
  }

  logger.info({ totalGenerated, orgCount: orgs.length }, 'Scheduled insight generation completed');
});
