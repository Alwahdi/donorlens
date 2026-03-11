import { WorkflowRepository, workflowRepository } from './repositories/workflow.repository.js';
import {
  WorkflowRunRepository,
  workflowRunRepository,
} from './repositories/workflow-run.repository.js';
import { WorkflowEngine, workflowEngine } from './engine.js';
import { workflowTemplates } from './templates.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { eventBus } from '../../infrastructure/events/bus.js';
import { logger } from '../../infrastructure/observability/logger.js';
import { queues } from '../../infrastructure/jobs/queues.js';
import { workflowMetrics } from './workflow-metrics.js';
import { NotFoundError, BadRequestError } from '../../infrastructure/errors/index.js';
import type { CreateWorkflowDto, UpdateWorkflowDto, WorkflowFiltersDto } from './validation.js';
import type { PaginationResult } from '../../infrastructure/database/base-repository.js';

export class WorkflowService {
  constructor(
    private readonly repository: WorkflowRepository = workflowRepository,
    private readonly runRepository: WorkflowRunRepository = workflowRunRepository,
    private readonly engine: WorkflowEngine = workflowEngine
  ) {}

  async listWorkflows(
    organizationId: string,
    filters: WorkflowFiltersDto
  ): Promise<PaginationResult<any>> {
    const cacheKey = `workflows:list:${organizationId}:${JSON.stringify(filters)}`;
    return cache.getOrSet(
      cacheKey,
      () => this.repository.findPaginated(organizationId, filters),
      120
    );
  }

  async getWorkflow(organizationId: string, workflowId: string): Promise<any> {
    const workflow = await this.repository.findById(workflowId);
    if (!workflow || (workflow.organizationId ?? workflow.organization_id) !== organizationId) {
      throw new NotFoundError('Workflow not found', 'WORKFLOW_NOT_FOUND');
    }
    return workflow;
  }

  async createWorkflow(
    organizationId: string,
    data: CreateWorkflowDto,
    userId: string
  ): Promise<any> {
    const workflow = await this.repository.create(
      {
        ...data,
        organization_id: organizationId,
        steps: JSON.stringify(data.steps),
        trigger_config: JSON.stringify(data.trigger_config),
        ...(data.retry_policy && { retry_policy: JSON.stringify(data.retry_policy) }),
        ...(data.on_failure_steps && { on_failure_steps: JSON.stringify(data.on_failure_steps) }),
      },
      userId
    );

    await eventBus.publish('workflow.created', {
      workflowId: workflow.id,
      organizationId,
      userId,
    });
    await this.invalidateListCache(organizationId);
    return workflow;
  }

  async updateWorkflow(
    organizationId: string,
    workflowId: string,
    data: UpdateWorkflowDto,
    userId: string
  ): Promise<any> {
    await this.getWorkflow(organizationId, workflowId);

    const updateData: any = { ...data };
    if (data.steps) updateData.steps = JSON.stringify(data.steps);
    if (data.trigger_config) updateData.trigger_config = JSON.stringify(data.trigger_config);
    if (data.retry_policy !== undefined)
      updateData.retry_policy = data.retry_policy ? JSON.stringify(data.retry_policy) : null;
    if (data.on_failure_steps !== undefined)
      updateData.on_failure_steps = data.on_failure_steps
        ? JSON.stringify(data.on_failure_steps)
        : null;

    const updated = await this.repository.update(workflowId, updateData);
    if (!updated) throw new NotFoundError('Workflow not found', 'WORKFLOW_NOT_FOUND');

    await eventBus.publish('workflow.updated', {
      workflowId: updated.id,
      organizationId,
      userId,
    });
    await this.invalidateListCache(organizationId);
    return updated;
  }

  async deleteWorkflow(organizationId: string, workflowId: string, userId: string): Promise<void> {
    await this.getWorkflow(organizationId, workflowId);
    const success = await this.repository.softDelete(workflowId);
    if (!success) throw new NotFoundError('Workflow not found', 'WORKFLOW_NOT_FOUND');

    await eventBus.publish('workflow.deleted', { workflowId, organizationId, userId });
    await this.invalidateListCache(organizationId);
  }

  async activateWorkflow(organizationId: string, workflowId: string, userId: string): Promise<any> {
    const workflow = await this.getWorkflow(organizationId, workflowId);
    const status = workflow.status ?? workflow.status;
    if (status === 'active') return workflow;
    if (status === 'archived') {
      throw new BadRequestError('Cannot activate an archived workflow', 'WORKFLOW_ARCHIVED');
    }

    const updated = await this.repository.update(workflowId, { status: 'active' });
    await eventBus.publish('workflow.activated', { workflowId, organizationId, userId });
    await this.invalidateListCache(organizationId);
    return updated;
  }

  async pauseWorkflow(organizationId: string, workflowId: string, userId: string): Promise<any> {
    const workflow = await this.getWorkflow(organizationId, workflowId);
    const status = workflow.status ?? workflow.status;
    if (status !== 'active') {
      throw new BadRequestError('Only active workflows can be paused', 'WORKFLOW_NOT_ACTIVE');
    }

    const updated = await this.repository.update(workflowId, { status: 'paused' });
    await eventBus.publish('workflow.paused', { workflowId, organizationId, userId });
    await this.invalidateListCache(organizationId);
    return updated;
  }

  async triggerWorkflow(
    organizationId: string,
    workflowId: string,
    contactId: string,
    userId: string,
    opts?: { contactIds?: string[] }
  ): Promise<any> {
    const workflow = await this.getWorkflow(organizationId, workflowId);
    const status = workflow.status ?? workflow.status;
    if (status !== 'active') {
      throw new BadRequestError('Workflow must be active to trigger', 'WORKFLOW_NOT_ACTIVE');
    }

    // Execution limits
    const maxDaily = workflow.maxRunsPerDay ?? workflow.max_runs_per_day;
    if (maxDaily != null) {
      const todayCount = await this.runRepository.countRunsToday(workflowId);
      if (todayCount >= maxDaily) {
        throw new BadRequestError(`Daily run limit reached (${maxDaily})`, 'WORKFLOW_DAILY_LIMIT');
      }
    }

    const maxConcurrent = workflow.maxConcurrentRuns ?? workflow.max_concurrent_runs;
    if (maxConcurrent != null) {
      const activeCount = await this.runRepository.countActiveRuns(workflowId);
      if (activeCount >= maxConcurrent) {
        throw new BadRequestError(
          `Concurrent run limit reached (${maxConcurrent})`,
          'WORKFLOW_CONCURRENT_LIMIT'
        );
      }
    }

    const approvalRequired =
      (workflow as any).approvalRequired ?? (workflow as any).approval_required ?? false;
    const runStatus = approvalRequired ? 'pending_approval' : 'running';

    const steps = typeof workflow.steps === 'string' ? JSON.parse(workflow.steps) : workflow.steps;
    const triggerConfig =
      typeof (workflow.triggerConfig ?? workflow.trigger_config) === 'string'
        ? JSON.parse(workflow.triggerConfig ?? workflow.trigger_config)
        : (workflow.triggerConfig ?? workflow.trigger_config ?? {});
    const retryPolicy = workflow.retryPolicy ?? workflow.retry_policy;
    const onFailureSteps = workflow.onFailureSteps ?? workflow.on_failure_steps;

    const snapshotConfig = {
      ...triggerConfig,
      retry_policy: retryPolicy,
      on_failure_steps: onFailureSteps,
    };

    const contactIds = opts?.contactIds ?? [];

    if (contactIds.length > 1) {
      return this.triggerBatch(
        organizationId,
        workflowId,
        contactIds,
        userId,
        workflow,
        steps,
        snapshotConfig,
        runStatus
      );
    }

    const run = await this.runRepository.create({
      workflow_id: workflowId,
      organization_id: organizationId,
      contact_id: contactId,
      triggered_by: userId,
      contact_ids: contactIds,
      status: runStatus,
      current_step: 0,
      step_results: JSON.stringify([]),
      snapshot_steps: JSON.stringify(steps),
      snapshot_config: JSON.stringify(snapshotConfig),
    });

    await this.repository.incrementRunCount(workflowId);
    workflowMetrics.incActiveRuns(organizationId);

    await eventBus.publish('workflow.triggered', {
      workflowId,
      runId: run.id,
      contactId,
      organizationId,
      userId,
    });

    if (!approvalRequired) {
      await queues['workflow-steps'].add(
        'execute-step',
        { runId: run.id, stepIndex: 0 },
        { jobId: `step-${run.id}-0` }
      );
    }

    await this.invalidateListCache(organizationId);
    return run;
  }

  async cancelRun(organizationId: string, runId: string, userId: string): Promise<any> {
    const run = await this.runRepository.findById(runId);
    if (!run) throw new NotFoundError('Run not found', 'RUN_NOT_FOUND');

    const runOrgId = run.organizationId ?? run.organization_id;
    if (runOrgId && runOrgId !== organizationId) {
      throw new NotFoundError('Run not found', 'RUN_NOT_FOUND');
    }

    const runStatus = run.status ?? (run as any).status;
    if (!['running', 'pending_approval', 'approved'].includes(runStatus)) {
      throw new BadRequestError(
        'Run cannot be canceled in its current state',
        'RUN_NOT_CANCELABLE'
      );
    }

    const canceled = await this.runRepository.cancelRun(runId, userId);
    if (!canceled) {
      throw new BadRequestError('Run could not be canceled', 'RUN_CANCEL_FAILED');
    }

    logger.info({ runId, userId, organizationId }, 'Workflow run canceled');
    return canceled;
  }

  async getRun(organizationId: string, runId: string): Promise<any> {
    const run = await this.runRepository.findById(runId);
    if (!run) throw new NotFoundError('Run not found', 'RUN_NOT_FOUND');

    const runOrgId = run.organizationId ?? run.organization_id;
    if (runOrgId && runOrgId !== organizationId) {
      throw new NotFoundError('Run not found', 'RUN_NOT_FOUND');
    }

    return run;
  }

  async duplicateWorkflow(
    organizationId: string,
    workflowId: string,
    userId: string
  ): Promise<any> {
    const workflow = await this.getWorkflow(organizationId, workflowId);

    const steps =
      typeof workflow.steps === 'string' ? workflow.steps : JSON.stringify(workflow.steps);
    const triggerConfig =
      typeof (workflow.triggerConfig ?? workflow.trigger_config) === 'string'
        ? (workflow.triggerConfig ?? workflow.trigger_config)
        : JSON.stringify(workflow.triggerConfig ?? workflow.trigger_config ?? {});

    const retryPolicy = workflow.retryPolicy ?? workflow.retry_policy;
    const onFailureSteps = workflow.onFailureSteps ?? workflow.on_failure_steps;

    const duplicate = await this.repository.create(
      {
        organization_id: organizationId,
        name: `${workflow.name} (copy)`,
        description: workflow.description,
        trigger_type: workflow.triggerType ?? workflow.trigger_type,
        trigger_config: triggerConfig,
        steps,
        template_id: workflow.templateId ?? workflow.template_id ?? null,
        approval_required: workflow.approvalRequired ?? workflow.approval_required ?? false,
        category: workflow.category ?? null,
        success_metric: workflow.successMetric ?? workflow.success_metric ?? null,
        max_runs_per_day: workflow.maxRunsPerDay ?? workflow.max_runs_per_day ?? null,
        max_concurrent_runs: workflow.maxConcurrentRuns ?? workflow.max_concurrent_runs ?? null,
        max_steps: workflow.maxSteps ?? workflow.max_steps ?? null,
        step_timeout_seconds: workflow.stepTimeoutSeconds ?? workflow.step_timeout_seconds ?? null,
        retry_policy: retryPolicy
          ? typeof retryPolicy === 'string'
            ? retryPolicy
            : JSON.stringify(retryPolicy)
          : null,
        on_failure_steps: onFailureSteps
          ? typeof onFailureSteps === 'string'
            ? onFailureSteps
            : JSON.stringify(onFailureSteps)
          : null,
        status: 'draft',
      },
      userId
    );

    await this.invalidateListCache(organizationId);
    return duplicate;
  }

  async approveRun(organizationId: string, runId: string): Promise<any> {
    const run = await this.runRepository.findById(runId);
    if (!run) throw new NotFoundError('Run not found', 'RUN_NOT_FOUND');

    const runStatus = run.status ?? (run as any).status;
    if (runStatus !== 'pending_approval') {
      throw new BadRequestError('Run is not pending approval', 'RUN_NOT_PENDING');
    }

    const updated = await this.runRepository.updateStatus(runId, 'approved');
    const currentStep = run.currentStep ?? run.current_step ?? 0;
    await queues['workflow-steps'].add(
      'execute-step',
      { runId, stepIndex: currentStep },
      { jobId: `step-${runId}-${currentStep}` }
    );
    return updated;
  }

  async rejectRun(organizationId: string, runId: string): Promise<any> {
    const run = await this.runRepository.findById(runId);
    if (!run) throw new NotFoundError('Run not found', 'RUN_NOT_FOUND');

    const runStatus = run.status ?? (run as any).status;
    if (runStatus !== 'pending_approval') {
      throw new BadRequestError('Run is not pending approval', 'RUN_NOT_PENDING');
    }

    return this.runRepository.updateStatus(runId, 'rejected');
  }

  async listPendingRuns(organizationId: string): Promise<any[]> {
    return this.runRepository.findPendingApproval(organizationId);
  }

  async getWorkflowRuns(
    organizationId: string,
    workflowId: string,
    params: { page?: number; limit?: number } = {}
  ): Promise<PaginationResult<any>> {
    await this.getWorkflow(organizationId, workflowId);
    return this.runRepository.findByWorkflow(workflowId, params);
  }

  private async triggerBatch(
    organizationId: string,
    workflowId: string,
    contactIds: string[],
    userId: string,
    workflow: any,
    steps: any[],
    snapshotConfig: any,
    runStatus: string
  ): Promise<any> {
    const batchId = crypto.randomUUID();
    const runs: any[] = [];

    for (const cid of contactIds) {
      const run = await this.runRepository.create({
        workflow_id: workflowId,
        organization_id: organizationId,
        contact_id: cid,
        triggered_by: userId,
        contact_ids: [],
        status: runStatus,
        current_step: 0,
        step_results: JSON.stringify([]),
        snapshot_steps: JSON.stringify(steps),
        snapshot_config: JSON.stringify(snapshotConfig),
        batch_id: batchId,
      });
      runs.push(run);
    }

    await this.repository.incrementRunCount(workflowId);
    workflowMetrics.incActiveRuns(organizationId, contactIds.length);

    if (runStatus !== 'pending_approval') {
      for (const run of runs) {
        await queues['workflow-steps'].add(
          'execute-step',
          { runId: run.id, stepIndex: 0 },
          { jobId: `step-${run.id}-0` }
        );
      }
    }

    await this.invalidateListCache(organizationId);
    return { batchId, runCount: runs.length, runs };
  }

  async getBatchStatus(organizationId: string, batchId: string): Promise<any> {
    const runs = await this.runRepository.findByBatchId(batchId);
    if (runs.length === 0) {
      throw new NotFoundError('Batch not found', 'BATCH_NOT_FOUND');
    }

    const firstRunOrg = runs[0].organizationId ?? runs[0].organization_id;
    if (firstRunOrg !== organizationId) {
      throw new NotFoundError('Batch not found', 'BATCH_NOT_FOUND');
    }

    const statusCounts: Record<string, number> = {};
    for (const run of runs) {
      const s = run.status ?? 'unknown';
      statusCounts[s] = (statusCounts[s] || 0) + 1;
    }

    return {
      batchId,
      totalRuns: runs.length,
      statusCounts,
      runs,
    };
  }

  getTemplates() {
    return workflowTemplates;
  }

  private async invalidateListCache(organizationId: string): Promise<void> {
    await cache.deletePattern(`workflows:list:${organizationId}:*`);
  }
}

export const workflowService = new WorkflowService();
