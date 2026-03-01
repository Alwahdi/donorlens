import { WorkflowRepository, workflowRepository } from './repositories/workflow.repository.js';
import { WorkflowRunRepository, workflowRunRepository } from './repositories/workflow-run.repository.js';
import { WorkflowEngine, workflowEngine } from './engine.js';
import { workflowTemplates } from './templates.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { eventBus } from '../../infrastructure/events/bus.js';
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

  async deleteWorkflow(
    organizationId: string,
    workflowId: string,
    userId: string
  ): Promise<void> {
    await this.getWorkflow(organizationId, workflowId);
    const success = await this.repository.softDelete(workflowId);
    if (!success) throw new NotFoundError('Workflow not found', 'WORKFLOW_NOT_FOUND');

    await eventBus.publish('workflow.deleted', { workflowId, organizationId, userId });
    await this.invalidateListCache(organizationId);
  }

  async activateWorkflow(
    organizationId: string,
    workflowId: string,
    userId: string
  ): Promise<any> {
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

  async pauseWorkflow(
    organizationId: string,
    workflowId: string,
    userId: string
  ): Promise<any> {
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
    userId: string
  ): Promise<any> {
    const workflow = await this.getWorkflow(organizationId, workflowId);
    const status = workflow.status ?? workflow.status;
    if (status !== 'active') {
      throw new BadRequestError('Workflow must be active to trigger', 'WORKFLOW_NOT_ACTIVE');
    }

    const run = await this.runRepository.create({
      workflow_id: workflowId,
      contact_id: contactId,
      status: 'running',
      current_step: 0,
      step_results: JSON.stringify([]),
    });

    await this.repository.incrementRunCount(workflowId);

    await eventBus.publish('workflow.triggered', {
      workflowId,
      runId: run.id,
      contactId,
      organizationId,
      userId,
    });

    this.engine.advanceRun(run.id).catch(() => {});

    await this.invalidateListCache(organizationId);
    return run;
  }

  async getWorkflowRuns(
    organizationId: string,
    workflowId: string,
    params: { page?: number; limit?: number } = {}
  ): Promise<PaginationResult<any>> {
    await this.getWorkflow(organizationId, workflowId);
    return this.runRepository.findByWorkflow(workflowId, params);
  }

  getTemplates() {
    return workflowTemplates;
  }

  private async invalidateListCache(organizationId: string): Promise<void> {
    await (cache as any).deletePattern?.(`workflows:list:${organizationId}:*`);
  }
}

export const workflowService = new WorkflowService();
