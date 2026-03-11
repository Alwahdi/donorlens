import { Job } from 'bull';
import { queues } from '../queues.js';
import { logger } from '../../observability/logger.js';

const STUCK_THRESHOLD_MINUTES = 10;

queues.workflows.process('detect-stuck-runs', async (_job: Job) => {
  const { workflowRunRepository } =
    await import('../../../modules/workflows/repositories/workflow-run.repository.js');
  const { workflowRepository } =
    await import('../../../modules/workflows/repositories/workflow.repository.js');

  const stuckRuns = await workflowRunRepository.findStuckRuns(STUCK_THRESHOLD_MINUTES);

  if (stuckRuns.length === 0) return;

  logger.warn({ count: stuckRuns.length }, 'Detected stuck workflow runs');

  let recovered = 0;
  let failed = 0;

  for (const run of stuckRuns) {
    try {
      const workflowId = run.workflowId ?? run.workflow_id;
      const workflow = await workflowRepository.findById(workflowId);

      if (!workflow) {
        await workflowRunRepository.markFailed(
          run.id,
          'Workflow no longer exists (stuck detection)'
        );
        failed++;
        continue;
      }

      const retryPolicy = workflow.retryPolicy ??
        workflow.retry_policy ?? { maxAttempts: 3, backoff: 'exponential', initialDelayMs: 1000 };
      const parsedPolicy = typeof retryPolicy === 'string' ? JSON.parse(retryPolicy) : retryPolicy;
      const retryCount = run.retryCount ?? run.retry_count ?? 0;

      if (retryCount < parsedPolicy.maxAttempts - 1) {
        const currentStep = run.currentStep ?? run.current_step ?? 0;

        const errorHistory =
          typeof (run.errorHistory ?? run.error_history) === 'string'
            ? JSON.parse(run.errorHistory ?? run.error_history)
            : (run.errorHistory ?? run.error_history ?? []);

        errorHistory.push({
          step: `step-${currentStep}`,
          stepIndex: currentStep,
          error: 'Run stuck — no heartbeat detected',
          timestamp: new Date().toISOString(),
          attempt: retryCount + 1,
        });

        await workflowRunRepository.updateRetryState(run.id, retryCount + 1, errorHistory);
        await workflowRunRepository.updateHeartbeat(run.id);
        await workflowRunRepository.setNextStepAt(run.id, null);

        await queues['workflow-steps'].add(
          'execute-step',
          { runId: run.id, stepIndex: currentStep },
          { jobId: `step-${run.id}-${currentStep}-stuck-retry-${retryCount + 1}` }
        );

        recovered++;
        logger.info(
          { runId: run.id, workflowId, currentStep, retryCount: retryCount + 1 },
          'Stuck run recovered — re-enqueuing step'
        );
      } else {
        await workflowRunRepository.markFailed(run.id, 'Run stuck and retries exhausted');
        failed++;
        logger.warn(
          { runId: run.id, workflowId, retryCount },
          'Stuck run failed — retries exhausted'
        );
      }
    } catch (err) {
      failed++;
      logger.error({ err, runId: run.id }, 'Error processing stuck run');
    }
  }

  logger.info({ total: stuckRuns.length, recovered, failed }, 'Stuck run detection completed');
});
