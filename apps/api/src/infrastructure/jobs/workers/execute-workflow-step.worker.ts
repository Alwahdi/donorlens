import { Job } from 'bull';
import { queues } from '../queues.js';
import { logger } from '../../observability/logger.js';

export interface WorkflowStepJobData {
  runId: string;
  stepIndex: number;
  branchIndex?: number;
  branchPath?: number[];
  isOnFailure?: boolean;
}

queues['workflow-steps'].process('execute-step', async (job: Job<WorkflowStepJobData>) => {
  const { runId, stepIndex, isOnFailure } = job.data;

  const { workflowRunRepository } =
    await import('../../../modules/workflows/repositories/workflow-run.repository.js');
  const { workflowRepository } =
    await import('../../../modules/workflows/repositories/workflow.repository.js');
  const { workflowEngine } = await import('../../../modules/workflows/engine.js');
  const { workflowMetrics } = await import('../../../modules/workflows/workflow-metrics.js');

  const run = await workflowRunRepository.findById(runId);
  if (!run) {
    logger.warn({ runId }, 'Workflow run not found — skipping step execution');
    return;
  }

  const runStatus = run.status ?? (run as any).status;
  if (['completed', 'failed', 'canceled', 'rejected'].includes(runStatus)) {
    logger.debug({ runId, status: runStatus }, 'Run already terminal — skipping');
    return;
  }

  await workflowRunRepository.updateHeartbeat(runId);

  if (runStatus === 'approved') {
    await workflowRunRepository.updateStatus(runId, 'running');
  }

  const snapshotSteps: any[] = run.snapshotSteps ?? run.snapshot_steps;
  const snapshotConfig = run.snapshotConfig ?? run.snapshot_config;

  if (!snapshotSteps || snapshotSteps.length === 0) {
    await workflowRunRepository.markFailed(runId, 'No snapshot steps found on run');
    return;
  }

  const steps = typeof snapshotSteps === 'string' ? JSON.parse(snapshotSteps) : snapshotSteps;

  if (stepIndex >= steps.length) {
    await workflowRunRepository.markCompleted(runId);
    workflowMetrics.recordRunCompletion(run);
    return;
  }

  const step = steps[stepIndex];
  const contactId = run.contactId ?? run.contact_id;
  const orgId = run.organizationId ?? run.organization_id;

  const workflow = await workflowRepository.findById(run.workflowId ?? run.workflow_id);
  const timeoutMs =
    ((workflow?.stepTimeoutSeconds ?? workflow?.step_timeout_seconds) || 300) * 1000;

  const contact = contactId ? await workflowEngine.loadContactSafe(orgId, contactId) : null;

  const stepTimer = workflowMetrics.startStepTimer(step.type, run.workflowId ?? run.workflow_id);

  const result = await workflowEngine.executeStep(run, step, contact, timeoutMs);

  const stepResults = parseStepResults(run);
  stepResults.push({
    stepId: step.id,
    type: step.type,
    ...result,
    executedAt: new Date().toISOString(),
    ...(isOnFailure ? { phase: 'on_failure' } : {}),
  });

  if (step.type === 'delay' && result.success) {
    stepTimer('success');
    await workflowRunRepository.updateStep(runId, stepIndex, stepResults);
    return;
  }

  if (step.type === 'wait_until' && result.success && result.result?.waiting) {
    stepTimer('success');
    await workflowRunRepository.updateStep(runId, stepIndex, stepResults);
    return;
  }

  if (!result.success) {
    stepTimer('failure');
    const retryPolicy = getRetryPolicy(step, workflow, snapshotConfig);
    const retryCount = run.retryCount ?? run.retry_count ?? 0;

    if (retryCount < retryPolicy.maxAttempts - 1) {
      const errorHistory = parseErrorHistory(run);
      errorHistory.push({
        step: step.id,
        stepIndex,
        error: result.error,
        timestamp: new Date().toISOString(),
        attempt: retryCount + 1,
      });

      await workflowRunRepository.updateRetryState(runId, retryCount + 1, errorHistory);
      await workflowRunRepository.updateStep(runId, stepIndex, stepResults);

      const delayMs = calculateBackoff(retryPolicy, retryCount);
      await queues['workflow-steps'].add(
        'execute-step',
        { runId, stepIndex },
        { delay: delayMs, jobId: `step-${runId}-${stepIndex}-retry-${retryCount + 1}` }
      );

      workflowMetrics.recordStepOutcome(step.type, 'retry');
      logger.info(
        { runId, stepIndex, retryCount: retryCount + 1, delayMs },
        'Step failed — scheduling retry'
      );
      return;
    }

    await workflowRunRepository.updateStep(runId, stepIndex, stepResults);
    await workflowRunRepository.markFailed(runId, result.error || 'Step execution failed');
    workflowMetrics.recordRunFailure(run);

    await executeOnFailureSteps(run, workflow, snapshotConfig);
    return;
  }

  stepTimer('success');

  if (step.type === 'condition' && result.result) {
    const conditionMet = result.result.conditionMet;
    const branch = conditionMet ? step.trueBranch : step.falseBranch;

    if (branch && branch.length > 0) {
      for (const branchStep of branch) {
        const branchResult = await workflowEngine.executeStep(run, branchStep, contact, timeoutMs);
        stepResults.push({
          stepId: branchStep.id,
          type: branchStep.type,
          ...branchResult,
          executedAt: new Date().toISOString(),
          branch: conditionMet ? 'true' : 'false',
        });

        if (branchStep.type === 'delay' && branchResult.success) {
          await workflowRunRepository.updateStep(runId, stepIndex, stepResults);
          return;
        }

        if (!branchResult.success) {
          await workflowRunRepository.updateStep(runId, stepIndex, stepResults);
          await workflowRunRepository.markFailed(runId, branchResult.error || 'Branch step failed');
          workflowMetrics.recordRunFailure(run);
          await executeOnFailureSteps(run, workflow, snapshotConfig);
          return;
        }
      }
    }
  }

  if (step.type === 'parallel') {
    await workflowRunRepository.updateStep(runId, stepIndex, stepResults);
    await handleParallelStep(runId, stepIndex, step, stepResults);
    return;
  }

  if (step.type === 'run_workflow' && result.result?.waiting) {
    await workflowRunRepository.updateStep(runId, stepIndex, stepResults);
    return;
  }

  const nextStep = stepIndex + 1;
  await workflowRunRepository.updateStep(runId, nextStep, stepResults);

  if (nextStep >= steps.length) {
    await workflowRunRepository.markCompleted(runId);
    workflowMetrics.recordRunCompletion(run);
  } else {
    await queues['workflow-steps'].add(
      'execute-step',
      { runId, stepIndex: nextStep },
      { jobId: `step-${runId}-${nextStep}` }
    );
  }
});

async function executeOnFailureSteps(run: any, _workflow: any, snapshotConfig: any): Promise<void> {
  // Only use snapshotted on_failure_steps — never fall back to live workflow data
  // to ensure deterministic execution matching the workflow version at trigger time
  const onFailureSteps = snapshotConfig?.on_failure_steps;

  if (!onFailureSteps || onFailureSteps.length === 0) return;

  const { workflowEngine } = await import('../../../modules/workflows/engine.js');
  const { workflowRunRepository } =
    await import('../../../modules/workflows/repositories/workflow-run.repository.js');

  const contactId = run.contactId ?? run.contact_id;
  const orgId = run.organizationId ?? run.organization_id;
  const contact = contactId ? await workflowEngine.loadContactSafe(orgId, contactId) : null;

  const stepResults = parseStepResults(run);
  const parsedSteps =
    typeof onFailureSteps === 'string' ? JSON.parse(onFailureSteps) : onFailureSteps;

  for (const step of parsedSteps) {
    try {
      const result = await workflowEngine.executeStep(run, step, contact);
      stepResults.push({
        stepId: step.id,
        type: step.type,
        ...result,
        executedAt: new Date().toISOString(),
        phase: 'on_failure',
      });
    } catch (err: any) {
      logger.error({ err, runId: run.id, stepId: step.id }, 'onFailure step execution error');
      stepResults.push({
        stepId: step.id,
        type: step.type,
        success: false,
        error: err.message,
        executedAt: new Date().toISOString(),
        phase: 'on_failure',
      });
    }
  }

  await workflowRunRepository.updateStep(
    run.id,
    run.currentStep ?? run.current_step ?? 0,
    stepResults
  );
}

async function handleParallelStep(
  runId: string,
  stepIndex: number,
  step: any,
  _stepResults: any[]
): Promise<void> {
  const { workflowRunRepository } =
    await import('../../../modules/workflows/repositories/workflow-run.repository.js');

  const branches: any[][] = step.branches || [];
  if (branches.length === 0) {
    const nextStep = stepIndex + 1;
    await workflowRunRepository.updateStep(runId, nextStep, _stepResults);
    await queues['workflow-steps'].add(
      'execute-step',
      { runId, stepIndex: nextStep },
      { jobId: `step-${runId}-${nextStep}` }
    );
    return;
  }

  const parallelState: Record<string, any> = {
    stepIndex,
    mode: step.config?.mode || 'all',
    totalBranches: branches.length,
    branches: {} as Record<string, string>,
    results: {} as Record<string, any[]>,
  };

  for (let i = 0; i < branches.length; i++) {
    parallelState.branches[String(i)] = 'pending';
    parallelState.results[String(i)] = [];
  }

  await workflowRunRepository.updateParallelState(runId, parallelState);

  for (let i = 0; i < branches.length; i++) {
    await queues['workflow-steps'].add(
      'execute-parallel-branch',
      { runId, stepIndex, branchIndex: i, branchStepIndex: 0 },
      { jobId: `parallel-${runId}-${stepIndex}-branch-${i}` }
    );
  }
}

function getRetryPolicy(
  step: any,
  workflow: any,
  snapshotConfig: any
): { maxAttempts: number; backoff: string; initialDelayMs: number } {
  const defaultPolicy = { maxAttempts: 3, backoff: 'exponential', initialDelayMs: 1000 };

  if (step.retry) {
    return { ...defaultPolicy, ...step.retry };
  }

  const workflowPolicy =
    snapshotConfig?.retry_policy ?? workflow?.retryPolicy ?? workflow?.retry_policy;

  if (workflowPolicy && typeof workflowPolicy === 'object') {
    return { ...defaultPolicy, ...workflowPolicy };
  }

  return defaultPolicy;
}

function calculateBackoff(
  policy: { backoff: string; initialDelayMs: number },
  retryCount: number
): number {
  if (policy.backoff === 'linear') {
    return policy.initialDelayMs * (retryCount + 1);
  }
  return policy.initialDelayMs * Math.pow(2, retryCount);
}

function parseStepResults(run: any): any[] {
  const raw = run.stepResults ?? run.step_results ?? [];
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  }
  return Array.isArray(raw) ? [...raw] : [];
}

function parseErrorHistory(run: any): any[] {
  const raw = run.errorHistory ?? run.error_history ?? [];
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  }
  return Array.isArray(raw) ? [...raw] : [];
}

// ── Parallel branch processor ─────────────────────────────────────────
queues['workflow-steps'].process('execute-parallel-branch', async (job: Job) => {
  const { runId, stepIndex, branchIndex, branchStepIndex } = job.data;

  const { workflowRunRepository } =
    await import('../../../modules/workflows/repositories/workflow-run.repository.js');
  const { workflowEngine } = await import('../../../modules/workflows/engine.js');
  const { workflowRepository } =
    await import('../../../modules/workflows/repositories/workflow.repository.js');

  const run = await workflowRunRepository.findById(runId);
  if (!run) return;

  const runStatus = run.status ?? (run as any).status;
  if (['completed', 'failed', 'canceled'].includes(runStatus)) return;

  await workflowRunRepository.updateHeartbeat(runId);

  const snapshotSteps =
    typeof (run.snapshotSteps ?? run.snapshot_steps) === 'string'
      ? JSON.parse(run.snapshotSteps ?? run.snapshot_steps)
      : (run.snapshotSteps ?? run.snapshot_steps);

  const parallelStep = snapshotSteps[stepIndex];
  const branches: any[][] = parallelStep.branches || [];
  const branch = branches[branchIndex];

  if (!branch || branchStepIndex >= branch.length) {
    await workflowRunRepository.updateBranchStatus(runId, String(branchIndex), 'completed');
    await checkParallelJoin(runId, stepIndex);
    return;
  }

  const step = branch[branchStepIndex];
  const contactId = run.contactId ?? run.contact_id;
  const orgId = run.organizationId ?? run.organization_id;
  const contact = contactId ? await workflowEngine.loadContactSafe(orgId, contactId) : null;

  const workflow = await workflowRepository.findById(run.workflowId ?? run.workflow_id);
  const timeoutMs =
    ((workflow?.stepTimeoutSeconds ?? workflow?.step_timeout_seconds) || 300) * 1000;

  const result = await workflowEngine.executeStep(run, step, contact, timeoutMs);

  await workflowRunRepository.appendBranchResult(runId, String(branchIndex), {
    stepId: step.id,
    type: step.type,
    ...result,
    executedAt: new Date().toISOString(),
  });

  if (!result.success) {
    await workflowRunRepository.updateBranchStatus(runId, String(branchIndex), 'failed');
    await checkParallelJoin(runId, stepIndex);
    return;
  }

  if (step.type === 'delay' && result.success) {
    // Delay in a parallel branch: schedule resumption by re-enqueuing with a delay
    const delayMs = result.result?.nextStepAt
      ? Math.max(0, new Date(result.result.nextStepAt).getTime() - Date.now())
      : 60000;
    await queues['workflow-steps'].add(
      'execute-parallel-branch',
      { runId, stepIndex, branchIndex, branchStepIndex: branchStepIndex + 1 },
      {
        delay: delayMs,
        jobId: `parallel-${runId}-${stepIndex}-branch-${branchIndex}-step-${branchStepIndex + 1}-delay`,
      }
    );
    return;
  }

  const nextBranchStep = branchStepIndex + 1;
  if (nextBranchStep >= branch.length) {
    await workflowRunRepository.updateBranchStatus(runId, String(branchIndex), 'completed');
    await checkParallelJoin(runId, stepIndex);
  } else {
    await queues['workflow-steps'].add(
      'execute-parallel-branch',
      { runId, stepIndex, branchIndex, branchStepIndex: nextBranchStep },
      { jobId: `parallel-${runId}-${stepIndex}-branch-${branchIndex}-step-${nextBranchStep}` }
    );
  }
});

async function checkParallelJoin(runId: string, stepIndex: number): Promise<void> {
  const { workflowRunRepository } =
    await import('../../../modules/workflows/repositories/workflow-run.repository.js');
  const { workflowMetrics } = await import('../../../modules/workflows/workflow-metrics.js');

  const run = await workflowRunRepository.findById(runId);
  if (!run) return;

  const parallelState = run.parallelState ?? run.parallel_state;
  if (!parallelState) return;

  const mode = parallelState.mode || 'all';
  const branchStatuses = Object.values(parallelState.branches || {}) as string[];
  const completedCount = branchStatuses.filter((s) => s === 'completed').length;
  const failedCount = branchStatuses.filter((s) => s === 'failed').length;
  const totalBranches = parallelState.totalBranches || branchStatuses.length;
  const finishedCount = completedCount + failedCount;

  let shouldAdvance = false;

  if (mode === 'any' && completedCount >= 1) {
    shouldAdvance = true;
  } else if (mode === 'all' && completedCount === totalBranches) {
    shouldAdvance = true;
  } else if (finishedCount === totalBranches) {
    if (failedCount > 0 && (mode === 'all' || completedCount === 0)) {
      await workflowRunRepository.markFailed(runId, 'Parallel branch(es) failed');
      workflowMetrics.recordRunFailure(run);
      return;
    }
    shouldAdvance = true;
  }

  if (shouldAdvance) {
    const snapshotSteps =
      typeof (run.snapshotSteps ?? run.snapshot_steps) === 'string'
        ? JSON.parse(run.snapshotSteps ?? run.snapshot_steps)
        : (run.snapshotSteps ?? run.snapshot_steps);

    const stepResults = parseStepResults(run);
    stepResults.push({
      stepId: `parallel-join-${stepIndex}`,
      type: 'parallel',
      success: true,
      result: { branchStatuses: parallelState.branches, branchResults: parallelState.results },
      executedAt: new Date().toISOString(),
    });

    const nextStep = stepIndex + 1;
    await workflowRunRepository.updateStep(runId, nextStep, stepResults);
    await workflowRunRepository.updateParallelState(runId, null);

    if (nextStep >= snapshotSteps.length) {
      await workflowRunRepository.markCompleted(runId);
      workflowMetrics.recordRunCompletion(run);
    } else {
      await queues['workflow-steps'].add(
        'execute-step',
        { runId, stepIndex: nextStep },
        { jobId: `step-${runId}-${nextStep}` }
      );
    }
  }
}
