import { Job } from 'bull';
import { queues } from '../queues.js';
import { logger } from '../../observability/logger.js';

queues.workflows.process('resume-delayed-runs', async (_job: Job) => {
  const { workflowRunRepository } =
    await import('../../../modules/workflows/repositories/workflow-run.repository.js');
  const { workflowRepository } =
    await import('../../../modules/workflows/repositories/workflow.repository.js');
  const { workflowEngine } = await import('../../../modules/workflows/engine.js');

  const pendingRuns = await workflowRunRepository.findPendingResume();

  if (pendingRuns.length === 0) return;

  logger.info({ count: pendingRuns.length }, 'Resuming delayed workflow runs');

  let succeeded = 0;
  let failed = 0;

  for (const run of pendingRuns) {
    try {
      const runStatus = run.status ?? (run as any).status;
      if (runStatus !== 'running') {
        logger.debug({ runId: run.id, status: runStatus }, 'Skipping non-running delayed run');
        continue;
      }

      // Atomic claim — prevents race conditions with concurrent workers
      const claimed = await workflowRunRepository.claimDelayedRun(run.id);
      if (!claimed) {
        logger.debug({ runId: run.id }, 'Delayed run already claimed by another worker');
        continue;
      }

      // Verify workflow still exists (not soft-deleted)
      const workflowId = run.workflowId ?? run.workflow_id;
      const workflow = await workflowRepository.findById(workflowId);
      if (!workflow) {
        await workflowRunRepository.markFailed(run.id, 'Workflow no longer exists');
        failed++;
        continue;
      }

      const nextStep = (run.currentStep ?? run.current_step ?? 0) + 1;
      await workflowRunRepository.updateStep(
        run.id,
        nextStep,
        typeof run.stepResults === 'string'
          ? JSON.parse(run.stepResults)
          : (run.stepResults ?? run.step_results ?? [])
      );

      await workflowEngine.advanceRun(run.id);
      succeeded++;
    } catch (err) {
      failed++;
      logger.error({ err, runId: run.id }, 'Failed to resume workflow run');
    }
  }

  logger.info(
    { total: pendingRuns.length, succeeded, failed },
    'Delayed workflow run resumption completed'
  );
});
