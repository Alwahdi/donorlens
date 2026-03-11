import { Job } from 'bull';
import { queues } from '../queues.js';
import { logger } from '../../observability/logger.js';

queues.workflows.process('resume-delayed-runs', async (_job: Job) => {
  const { workflowRunRepository } =
    await import('../../../modules/workflows/repositories/workflow-run.repository.js');
  const { workflowRepository } =
    await import('../../../modules/workflows/repositories/workflow.repository.js');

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

      const claimed = await workflowRunRepository.claimDelayedRun(run.id);
      if (!claimed) {
        logger.debug({ runId: run.id }, 'Delayed run already claimed by another worker');
        continue;
      }

      const workflowId = run.workflowId ?? run.workflow_id;
      const workflow = await workflowRepository.findById(workflowId);
      if (!workflow) {
        await workflowRunRepository.markFailed(run.id, 'Workflow no longer exists');
        failed++;
        continue;
      }

      const currentStep = run.currentStep ?? run.current_step ?? 0;
      const snapshotSteps = run.snapshotSteps ?? run.snapshot_steps;
      const steps =
        typeof snapshotSteps === 'string' ? JSON.parse(snapshotSteps) : (snapshotSteps ?? []);
      const currentStepDef = steps[currentStep];

      // wait_until: re-enqueue at same stepIndex so the worker re-evaluates the condition
      if (currentStepDef?.type === 'wait_until') {
        await queues['workflow-steps'].add(
          'execute-step',
          { runId: run.id, stepIndex: currentStep },
          { jobId: `step-${run.id}-${currentStep}-waituntil-${Date.now()}` }
        );
        succeeded++;
        continue;
      }

      // run_workflow with waitForCompletion: check child run status before advancing
      if (currentStepDef?.type === 'run_workflow') {
        const stepResults =
          typeof (run.stepResults ?? run.step_results) === 'string'
            ? JSON.parse(run.stepResults ?? run.step_results)
            : (run.stepResults ?? run.step_results ?? []);

        const lastResult = stepResults[stepResults.length - 1];
        if (lastResult?.result?.waitForCompletion && lastResult?.result?.childRunId) {
          const childRun = await workflowRunRepository.findById(lastResult.result.childRunId);
          const childStatus = childRun?.status ?? (childRun as any)?.status;

          if (childStatus === 'completed') {
            // Child done — advance to next step
            stepResults[stepResults.length - 1] = {
              ...lastResult,
              result: { ...lastResult.result, waiting: false, childStatus: 'completed' },
            };
            const nextStep = currentStep + 1;
            await workflowRunRepository.updateStep(run.id, nextStep, stepResults);

            if (nextStep >= steps.length) {
              const { workflowMetrics } =
                await import('../../../modules/workflows/workflow-metrics.js');
              await workflowRunRepository.markCompleted(run.id);
              workflowMetrics.recordRunCompletion(run);
            } else {
              await queues['workflow-steps'].add(
                'execute-step',
                { runId: run.id, stepIndex: nextStep },
                { jobId: `step-${run.id}-${nextStep}` }
              );
            }
            succeeded++;
            continue;
          }

          if (['failed', 'canceled', 'rejected'].includes(childStatus)) {
            await workflowRunRepository.markFailed(
              run.id,
              `Child workflow run ${lastResult.result.childRunId} ${childStatus}`
            );
            failed++;
            continue;
          }

          // Child still running — check timeout
          const startedAt = new Date(lastResult.result.startedAt).getTime();
          const timeoutMs = (lastResult.result.timeoutMinutes ?? 60) * 60000;
          if (Date.now() - startedAt > timeoutMs) {
            await workflowRunRepository.markFailed(
              run.id,
              `Child workflow timed out after ${lastResult.result.timeoutMinutes}m`
            );
            failed++;
            continue;
          }

          // Still waiting — schedule next check
          await workflowRunRepository.setNextStepAt(run.id, new Date(Date.now() + 30000));
          succeeded++;
          continue;
        }
      }

      // Default: delay step or unknown — advance to next step
      const nextStep = currentStep + 1;
      await workflowRunRepository.updateStep(
        run.id,
        nextStep,
        typeof run.stepResults === 'string'
          ? JSON.parse(run.stepResults)
          : (run.stepResults ?? run.step_results ?? [])
      );

      await queues['workflow-steps'].add(
        'execute-step',
        { runId: run.id, stepIndex: nextStep },
        { jobId: `step-${run.id}-${nextStep}` }
      );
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
