import { queues } from '../queues.js';
import { logger } from '../../observability/logger.js';
import { db } from '../../database/kysely.js';

queues.workflows.process('run-playbook', async (job: any) => {
  const { organizationId, runId } = job.data as {
    organizationId: string;
    runId: string;
  };

  logger.info({ runId, organizationId }, 'Running playbook');

  const { executePlaybookRun } =
    await import('../../../modules/ai-intelligence/playbook-executor.js');

  await executePlaybookRun(organizationId, runId);
});

queues.workflows.process('resume-playbook-runs', async () => {
  const pausedRuns = await db
    .selectFrom('playbook_runs')
    .selectAll()
    .where('status', '=', 'paused')
    .execute();

  for (const run of pausedRuns) {
    const results = (run as any).stepResults ?? (run as any).step_results;
    const lastResult =
      Array.isArray(results) && results.length > 0 ? results[results.length - 1] : null;

    if (!lastResult || lastResult.type !== 'wait') continue;

    const completedAt = new Date(lastResult.completedAt);
    const waitDays = lastResult.data?.days ?? 1;
    const resumeAfter = new Date(completedAt.getTime() + waitDays * 24 * 60 * 60 * 1000);

    if (new Date() >= resumeAfter) {
      const orgId = (run as any).organizationId ?? (run as any).organization_id;
      logger.info({ runId: run.id, organizationId: orgId }, 'Resuming paused playbook run');

      await db
        .updateTable('playbook_runs')
        .set({ status: 'approved' })
        .where('id', '=', run.id)
        .execute();

      await queues.workflows.add('run-playbook', {
        organizationId: orgId,
        runId: run.id,
      });
    }
  }
});
