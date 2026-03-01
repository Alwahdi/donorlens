import { Job } from 'bull';
import { queues } from '../queues.js';
import { logger } from '../../observability/logger.js';

queues.workflows.process('resume-delayed-runs', async (_job: Job) => {
  const { workflowRunRepository } = await import(
    '../../../modules/workflows/repositories/workflow-run.repository.js'
  );
  const { workflowEngine } = await import('../../../modules/workflows/engine.js');

  const pendingRuns = await workflowRunRepository.findPendingResume();

  if (pendingRuns.length === 0) return;

  logger.info({ count: pendingRuns.length }, 'Resuming delayed workflow runs');

  let succeeded = 0;
  let failed = 0;

  for (const run of pendingRuns) {
    try {
      const nextStep = (run.currentStep ?? run.current_step ?? 0) + 1;
      await workflowRunRepository.updateStep(
        run.id,
        nextStep,
        typeof run.stepResults === 'string'
          ? JSON.parse(run.stepResults)
          : (run.stepResults ?? run.step_results ?? [])
      );
      await workflowRunRepository.setNextStepAt(run.id, null as any);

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
