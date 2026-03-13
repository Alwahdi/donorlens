import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TaskService } from '../service.js';
import { NotFoundError } from '../../../infrastructure/errors/index.js';

vi.mock('../repositories/task.repository.js', () => ({
  taskRepository: {
    findPaginated: vi.fn(),
    findById: vi.fn(),
    findByContact: vi.fn(),
    findOverdue: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    markCompleted: vi.fn(),
    hardDelete: vi.fn(),
  },
  TaskRepository: class {},
}));

vi.mock('../../../infrastructure/cache/redis.js', () => ({
  cache: {
    getOrSet: vi.fn(),
    clear: vi.fn(),
    get: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
    deletePattern: vi.fn(),
  },
}));

vi.mock('../../../infrastructure/events/bus.js', () => ({
  eventBus: { publish: vi.fn() },
}));

import { taskRepository } from '../repositories/task.repository.js';
import { cache } from '../../../infrastructure/cache/redis.js';
import { eventBus } from '../../../infrastructure/events/bus.js';

const mockRepo = taskRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockCache = cache as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockBus = eventBus as unknown as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'org-test-123';
const USER_ID = 'user-test-456';
const TASK_ID = 'task-test-789';
const CONTACT_ID = 'contact-test-111';

const mockTask = {
  id: TASK_ID,
  organizationId: ORG_ID,
  title: 'Follow up with donor',
  status: 'open',
  priority: 'medium',
  createdBy: USER_ID,
};

describe('TaskService', () => {
  let service: TaskService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new TaskService(taskRepository as any);
  });

  describe('listTasks', () => {
    it('caches results with 2-minute TTL', async () => {
      const page = { data: [mockTask], pagination: { total: 1, page: 1, limit: 20 } };
      mockCache.getOrSet.mockResolvedValueOnce(page);

      await service.listTasks(ORG_ID, { page: 1, limit: 20 } as any);

      expect(mockCache.getOrSet).toHaveBeenCalledWith(
        expect.stringContaining(`tasks:list:${ORG_ID}`),
        expect.any(Function),
        120
      );
    });

    it('passes filters to cache key', async () => {
      mockCache.getOrSet.mockResolvedValueOnce({ data: [], pagination: {} });
      const filters = { page: 1, limit: 20, status: 'open', priority: 'high' };

      await service.listTasks(ORG_ID, filters as any);

      expect(mockCache.getOrSet).toHaveBeenCalledWith(
        expect.stringContaining('open'),
        expect.any(Function),
        120
      );
    });
  });

  describe('getTask', () => {
    it('returns task for correct org', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockTask);

      const result = await service.getTask(ORG_ID, TASK_ID);

      expect(result).toEqual(mockTask);
      expect(mockRepo.findById).toHaveBeenCalledWith(TASK_ID);
    });

    it('throws NotFoundError when task is null', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);

      await expect(service.getTask(ORG_ID, TASK_ID)).rejects.toThrow(NotFoundError);
    });

    it('throws NotFoundError for wrong org', async () => {
      mockRepo.findById.mockResolvedValueOnce({ ...mockTask, organizationId: 'other-org' });

      await expect(service.getTask(ORG_ID, TASK_ID)).rejects.toMatchObject({
        code: 'TASK_NOT_FOUND',
      });
    });

    it('handles snake_case organization_id', async () => {
      mockRepo.findById.mockResolvedValueOnce({
        id: TASK_ID,
        organization_id: ORG_ID,
        title: 'Test',
      });

      const result = await service.getTask(ORG_ID, TASK_ID);
      expect(result.id).toBe(TASK_ID);
    });
  });

  describe('createTask', () => {
    it('creates task and publishes task.created', async () => {
      mockRepo.create.mockResolvedValueOnce(mockTask);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.deletePattern.mockResolvedValue(undefined);

      const result = await service.createTask(
        ORG_ID,
        { title: 'Follow up with donor', priority: 'medium' } as any,
        USER_ID
      );

      expect(result).toEqual(mockTask);
      expect(mockRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          organization_id: ORG_ID,
          created_by: USER_ID,
          title: 'Follow up with donor',
        })
      );
      expect(mockBus.publish).toHaveBeenCalledWith(
        'task.created',
        expect.objectContaining({
          taskId: TASK_ID,
          organizationId: ORG_ID,
        })
      );
    });

    it('sets default source to manual', async () => {
      mockRepo.create.mockResolvedValueOnce(mockTask);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.deletePattern.mockResolvedValue(undefined);

      await service.createTask(ORG_ID, { title: 'T', priority: 'low' } as any, USER_ID);

      expect(mockRepo.create).toHaveBeenCalledWith(expect.objectContaining({ source: 'manual' }));
    });

    it('accepts custom source and sourceRef', async () => {
      mockRepo.create.mockResolvedValueOnce(mockTask);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.deletePattern.mockResolvedValue(undefined);

      await service.createTask(
        ORG_ID,
        { title: 'T', priority: 'low' } as any,
        USER_ID,
        'automation',
        'wf-123'
      );

      expect(mockRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ source: 'automation', source_ref: 'wf-123' })
      );
    });

    it('invalidates list cache after creation', async () => {
      mockRepo.create.mockResolvedValueOnce(mockTask);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.deletePattern.mockResolvedValue(undefined);

      await service.createTask(ORG_ID, { title: 'T', priority: 'low' } as any, USER_ID);

      expect(mockCache.deletePattern).toHaveBeenCalledWith(
        expect.stringContaining(`tasks:list:${ORG_ID}`)
      );
    });
  });

  describe('updateTask', () => {
    it('updates and publishes task.updated', async () => {
      const updated = { ...mockTask, title: 'New Title' };
      mockRepo.findById.mockResolvedValueOnce(mockTask);
      mockRepo.update.mockResolvedValueOnce(updated);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.deletePattern.mockResolvedValue(undefined);

      const result = await service.updateTask(
        ORG_ID,
        TASK_ID,
        { title: 'New Title' } as any,
        USER_ID
      );

      expect(result.title).toBe('New Title');
      expect(mockBus.publish).toHaveBeenCalledWith(
        'task.updated',
        expect.objectContaining({ taskId: TASK_ID })
      );
    });

    it('throws NotFoundError when update returns null', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockTask);
      mockRepo.update.mockResolvedValueOnce(null);

      await expect(
        service.updateTask(ORG_ID, TASK_ID, { title: 'X' } as any, USER_ID)
      ).rejects.toThrow(NotFoundError);
    });

    it('only sends defined fields to repository', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockTask);
      mockRepo.update.mockResolvedValueOnce(mockTask);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.deletePattern.mockResolvedValue(undefined);

      await service.updateTask(ORG_ID, TASK_ID, { priority: 'urgent' } as any, USER_ID);

      const updateArg = mockRepo.update.mock.calls[0][1];
      expect(updateArg).toHaveProperty('priority', 'urgent');
      expect(updateArg).not.toHaveProperty('title');
    });
  });

  describe('completeTask', () => {
    it('marks task completed and publishes event', async () => {
      const completed = { ...mockTask, status: 'completed' };
      mockRepo.findById.mockResolvedValueOnce(mockTask);
      mockRepo.markCompleted.mockResolvedValueOnce(completed);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.deletePattern.mockResolvedValue(undefined);

      const result = await service.completeTask(ORG_ID, TASK_ID, USER_ID);

      expect(result.status).toBe('completed');
      expect(mockRepo.markCompleted).toHaveBeenCalledWith(TASK_ID);
      expect(mockBus.publish).toHaveBeenCalledWith(
        'task.completed',
        expect.objectContaining({ taskId: TASK_ID })
      );
    });

    it('throws NotFoundError when markCompleted returns null', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockTask);
      mockRepo.markCompleted.mockResolvedValueOnce(null);

      await expect(service.completeTask(ORG_ID, TASK_ID, USER_ID)).rejects.toThrow(NotFoundError);
    });
  });

  describe('deleteTask', () => {
    it('hard-deletes and publishes task.deleted', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockTask);
      mockRepo.hardDelete.mockResolvedValueOnce(true);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.deletePattern.mockResolvedValue(undefined);

      await service.deleteTask(ORG_ID, TASK_ID, USER_ID);

      expect(mockRepo.hardDelete).toHaveBeenCalledWith(TASK_ID);
      expect(mockBus.publish).toHaveBeenCalledWith(
        'task.deleted',
        expect.objectContaining({ taskId: TASK_ID })
      );
    });

    it('throws NotFoundError when hardDelete returns false', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockTask);
      mockRepo.hardDelete.mockResolvedValueOnce(false);

      await expect(service.deleteTask(ORG_ID, TASK_ID, USER_ID)).rejects.toThrow(NotFoundError);
    });
  });

  describe('listContactTasks', () => {
    it('caches with contact-specific key', async () => {
      const page = { data: [mockTask], pagination: { total: 1, page: 1, limit: 20 } };
      mockCache.getOrSet.mockResolvedValueOnce(page);

      await service.listContactTasks(ORG_ID, CONTACT_ID, { page: 1, limit: 20 } as any);

      expect(mockCache.getOrSet).toHaveBeenCalledWith(
        expect.stringContaining(`tasks:contact:${ORG_ID}:${CONTACT_ID}`),
        expect.any(Function),
        120
      );
    });
  });
});
