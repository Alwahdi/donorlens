import { Job } from 'bull';
import { queues } from '../../jobs/queues.js';
import { db } from '../../database/kysely.js';
import { logger } from '../../observability/logger.js';

// Import signal computers in dependency order (engagement before upgrade)
import '../signals/giving-score.js';
import '../signals/churn-risk.js';
import '../signals/engagement-score.js';
import '../signals/campaign-velocity.js';
import '../signals/upgrade-potential.js';

import { computeAllSignalsForOrg } from '../signals/signal-computer.js';
import { signalRepository } from '../repositories/signal.repository.js';

queues.analytics.process('compute-signals', async (_job: Job) => {
  // Cleanup expired signals first
  const deleted = await signalRepository.deleteExpired();
  if (deleted > 0) {
    logger.info({ deleted }, 'Expired signals cleaned up');
  }

  const orgs = await db
    .selectFrom('organizations')
    .select(['id', 'name'])
    .execute();

  let totalComputed = 0;

  for (const org of orgs) {
    try {
      const count = await computeAllSignalsForOrg(org.id);
      totalComputed += count;

      if (count > 0) {
        logger.info(
          { organizationId: org.id, computed: count },
          'Signals computed for organization'
        );
      }
    } catch (err) {
      logger.error(
        { err, organizationId: org.id },
        'Failed to compute signals for organization'
      );
    }
  }

  logger.info(
    { orgCount: orgs.length, totalComputed },
    'Nightly signal computation completed'
  );
});
