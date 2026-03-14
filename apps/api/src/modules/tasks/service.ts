import { TaskRepository, taskRepository } from './repositories/task.repository.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { eventBus } from '../../infrastructure/events/bus.js';
import { NotFoundError, BadRequestError } from '../../infrastructure/errors/index.js';
import type { CreateTaskDto, UpdateTaskDto, TaskFiltersDto } from './validation.js';
import type { PaginationResult } from '../../infrastructure/database/base-repository.js';

export class TaskService {
  constructor(private readonly repository: TaskRepository = taskRepository) {}

  async listTasks(organizationId: string, filters: TaskFiltersDto): Promise<PaginationResult<any>> {
    const cacheKey = `tasks:list:${organizationId}:${JSON.stringify(filters, Object.keys(filters).sort())}`;

    return cache.getOrSet(
      cacheKey,
      () => this.repository.findPaginated(organizationId, filters),
      120
    );
  }

  async getTask(organizationId: string, taskId: string): Promise<any> {
    const task = await this.repository.findById(taskId);

    if (!task || (task.organizationId ?? task.organization_id) !== organizationId) {
      throw new NotFoundError('Task not found', 'TASK_NOT_FOUND');
    }

    return task;
  }

  async createTask(
    organizationId: string,
    data: CreateTaskDto,
    userId: string,
    source: string = 'manual',
    sourceRef?: string
  ): Promise<any> {
    const dbData: Record<string, any> = {
      organization_id: organizationId,
      created_by: userId,
      title: data.title,
      description: data.description ?? null,
      contact_id: data.contactId ?? null,
      campaign_id: data.campaignId ?? null,
      event_id: data.eventId ?? null,
      assigned_to: data.assignedTo ?? null,
      priority: data.priority,
      due_date: data.dueDate ?? null,
      tags: data.tags ?? [],
      metadata: data.metadata ?? {},
      source,
      source_ref: sourceRef ?? null,
    };

    const task = await this.repository.create(dbData);

    await eventBus.publish('task.created', {
      taskId: task.id,
      organizationId,
      userId,
      data: task,
    });

    await this.invalidateListCache(organizationId);
    return task;
  }

  async updateTask(
    organizationId: string,
    taskId: string,
    data: UpdateTaskDto,
    userId: string
  ): Promise<any> {
    await this.getTask(organizationId, taskId);

    const dbData: Record<string, any> = {};
    if (data.title !== undefined) dbData.title = data.title;
    if (data.description !== undefined) dbData.description = data.description;
    if (data.contactId !== undefined) dbData.contact_id = data.contactId;
    if (data.campaignId !== undefined) dbData.campaign_id = data.campaignId;
    if (data.eventId !== undefined) dbData.event_id = data.eventId;
    if (data.assignedTo !== undefined) dbData.assigned_to = data.assignedTo;
    if (data.priority !== undefined) dbData.priority = data.priority;
    if (data.dueDate !== undefined) dbData.due_date = data.dueDate;
    if (data.status !== undefined) dbData.status = data.status;
    if (data.tags !== undefined) dbData.tags = data.tags;
    if (data.metadata !== undefined) dbData.metadata = data.metadata;

    const updated = await this.repository.update(taskId, dbData);

    if (!updated) {
      throw new NotFoundError('Task not found', 'TASK_NOT_FOUND');
    }

    await eventBus.publish('task.updated', {
      taskId: updated.id,
      organizationId,
      userId,
      data: updated,
    });

    await this.invalidateListCache(organizationId);
    return updated;
  }

  async completeTask(organizationId: string, taskId: string, userId: string): Promise<any> {
    const task = await this.getTask(organizationId, taskId);

    const status = task.status;
    if (status === 'completed') {
      throw new BadRequestError('Task is already completed', 'TASK_ALREADY_COMPLETED');
    }
    if (status === 'canceled') {
      throw new BadRequestError('Cannot complete a canceled task', 'TASK_CANCELED');
    }

    const completed = await this.repository.markCompleted(taskId);

    if (!completed) {
      throw new NotFoundError('Task not found', 'TASK_NOT_FOUND');
    }

    await eventBus.publish('task.completed', {
      taskId: completed.id,
      organizationId,
      userId,
      data: completed,
    });

    await this.invalidateListCache(organizationId);
    return completed;
  }

  async deleteTask(organizationId: string, taskId: string, userId: string): Promise<void> {
    const existing = await this.getTask(organizationId, taskId);

    const deleted = await this.repository.hardDelete(taskId);
    if (!deleted) {
      throw new NotFoundError('Task not found', 'TASK_NOT_FOUND');
    }

    await eventBus.publish('task.deleted', {
      taskId,
      organizationId,
      userId,
      data: existing,
    });

    await this.invalidateListCache(organizationId);
  }

  async listContactTasks(
    organizationId: string,
    contactId: string,
    filters: TaskFiltersDto
  ): Promise<PaginationResult<any>> {
    const cacheKey = `tasks:contact:${organizationId}:${contactId}:${JSON.stringify(filters, Object.keys(filters).sort())}`;

    return cache.getOrSet(
      cacheKey,
      () => this.repository.findByContact(organizationId, contactId, filters),
      120
    );
  }

  private async invalidateListCache(organizationId: string): Promise<void> {
    await cache.deletePattern(`tasks:list:${organizationId}:*`);
    await cache.deletePattern(`tasks:contact:${organizationId}:*`);
  }
}

export const taskService = new TaskService();
