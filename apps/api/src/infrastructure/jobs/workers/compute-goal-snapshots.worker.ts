import { Job } from 'bull';
import { queues } from '../queues.js';
import { db } from '../../database/kysely.js';
import { logger } from '../../observability/logger.js';

queues.ai.process('compute-goal-snapshots', async (_job: Job) => {
  const { computeSnapshot } = await import('../../../modules/ai-intelligence/goals/service.js');

  const goals = await db
    .selectFrom('fundraising_goals')
    .where('status', '=', 'active')
    .select(['id', 'organization_id'])
    .execute();

  let computed = 0;
  let failed = 0;

  for (const goal of goals) {
    const orgId = (goal as any).organizationId ?? (goal as any).organization_id;
    try {
      await computeSnapshot(orgId, goal.id);
      computed++;
    } catch (err) {
      failed++;
      logger.error(
        { err, goalId: goal.id, organizationId: orgId },
        'Failed to compute goal snapshot'
      );
    }
  }

  logger.info(
    { total: goals.length, computed, failed },
    'Daily goal snapshot computation completed'
  );
});
