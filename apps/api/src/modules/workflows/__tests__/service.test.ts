import { describe, it, expect, vi, beforeEach } from 'vitest';
import { WorkflowService } from '../service.js';
import { NotFoundError, BadRequestError } from '../../../infrastructure/errors/index.js';

vi.mock('../repositories/workflow.repository.js', () => ({
  workflowRepository: {
    findPaginated: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    softDelete: vi.fn(),
    incrementRunCount: vi.fn(),
    findActive: vi.fn(),
  },
  WorkflowRepository: class {},
}));

vi.mock('../repositories/workflow-run.repository.js', () => ({
  workflowRunRepository: {
    create: vi.fn(),
    findByWorkflow: vi.fn(),
    findById: vi.fn(),
    updateStep: vi.fn(),
    markCompleted: vi.fn(),
    markFailed: vi.fn(),
    setNextStepAt: vi.fn(),
    countRunsToday: vi.fn(),
    countActiveRuns: vi.fn(),
    cancelRun: vi.fn(),
    findPendingApproval: vi.fn(),
    updateStatus: vi.fn(),
    findByBatchId: vi.fn(),
    updateHeartbeat: vi.fn(),
    updateRetryState: vi.fn(),
  },
  WorkflowRunRepository: class {},
}));

vi.mock('../engine.js', () => ({
  workflowEngine: {
    advanceRun: vi.fn().mockResolvedValue(undefined),
    executeStep: vi.fn(),
    loadContactSafe: vi.fn(),
  },
  WorkflowEngine: class {},
}));

vi.mock('../../../infrastructure/jobs/queues.js', () => ({
  queues: {
    'workflow-steps': {
      add: vi.fn().mockResolvedValue({ id: 'job-1' }),
      process: vi.fn(),
      getRepeatableJobs: async () => [],
      removeRepeatableByKey: async () => {},
      close: async () => {},
      on: () => {},
    },
  },
}));

vi.mock('../workflow-metrics.js', () => ({
  workflowMetrics: {
    startStepTimer: vi.fn().mockReturnValue(vi.fn()),
    recordStepOutcome: vi.fn(),
    incActiveRuns: vi.fn(),
    decActiveRuns: vi.fn(),
    recordRunCompletion: vi.fn(),
    recordRunFailure: vi.fn(),
    incRetries: vi.fn(),
    incBatches: vi.fn(),
  },
}));

vi.mock('../templates.js', () => ({
  workflowTemplates: [{ id: 'welcome-series', name: 'Welcome Series', category: 'engagement' }],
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

vi.mock('../../../infrastructure/observability/logger.js', () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

import { workflowRepository } from '../repositories/workflow.repository.js';
import { workflowRunRepository } from '../repositories/workflow-run.repository.js';
import { workflowEngine } from '../engine.js';
import { cache } from '../../../infrastructure/cache/redis.js';
import { eventBus } from '../../../infrastructure/events/bus.js';
import { queues } from '../../../infrastructure/jobs/queues.js';

const mockRepo = workflowRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockRunRepo = workflowRunRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockEngine = workflowEngine as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockCache = cache as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockBus = eventBus as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockQueues = queues as unknown as Record<string, Record<string, ReturnType<typeof vi.fn>>>;

const ORG_ID = 'org-test-123';
const USER_ID = 'user-test-456';
const WORKFLOW_ID = 'wf-test-789';
const RUN_ID = 'run-test-111';
const CONTACT_ID = 'contact-test-222';

const mockWorkflow = {
  id: WORKFLOW_ID,
  organizationId: ORG_ID,
  name: 'Welcome Series',
  status: 'draft',
  triggerType: 'manual',
  steps: [],
};

const mockRun = {
  id: RUN_ID,
  workflowId: WORKFLOW_ID,
  contactId: CONTACT_ID,
  status: 'running',
  currentStep: 0,
};

describe('WorkflowService', () => {
  let service: WorkflowService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new WorkflowService(
      workflowRepository as any,
      workflowRunRepository as any,
      workflowEngine as any
    );
  });

  describe('listWorkflows', () => {
    it('caches results with 2-minute TTL', async () => {
      const page = { data: [mockWorkflow], pagination: { total: 1, page: 1, limit: 20 } };
      mockCache.getOrSet.mockResolvedValueOnce(page);

      await service.listWorkflows(ORG_ID, { page: 1, limit: 20 } as any);

      expect(mockCache.getOrSet).toHaveBeenCalledWith(
        expect.stringContaining(`workflows:list:${ORG_ID}`),
        expect.any(Function),
        120
      );
    });
  });

  describe('getWorkflow', () => {
    it('returns workflow for correct org', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockWorkflow);

      const result = await service.getWorkflow(ORG_ID, WORKFLOW_ID);
      expect(result).toEqual(mockWorkflow);
    });

    it('throws NotFoundError when null', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);

      await expect(service.getWorkflow(ORG_ID, WORKFLOW_ID)).rejects.toThrow(NotFoundError);
    });

    it('throws NotFoundError for wrong org', async () => {
      mockRepo.findById.mockResolvedValueOnce({ ...mockWorkflow, organizationId: 'other-org' });

      await expect(service.getWorkflow(ORG_ID, WORKFLOW_ID)).rejects.toMatchObject({
        code: 'WORKFLOW_NOT_FOUND',
      });
    });

    it('handles snake_case organization_id', async () => {
      mockRepo.findById.mockResolvedValueOnce({
        id: WORKFLOW_ID,
        organization_id: ORG_ID,
        name: 'Test',
      });

      const result = await service.getWorkflow(ORG_ID, WORKFLOW_ID);
      expect(result.id).toBe(WORKFLOW_ID);
    });
  });

  describe('createWorkflow', () => {
    it('creates workflow and publishes event', async () => {
      mockRepo.create.mockResolvedValueOnce(mockWorkflow);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.deletePattern.mockResolvedValue(undefined);

      const result = await service.createWorkflow(
        ORG_ID,
        { name: 'Welcome Series', trigger_type: 'manual', steps: [], trigger_config: {} } as any,
        USER_ID
      );

      expect(result).toEqual(mockWorkflow);
      expect(mockBus.publish).toHaveBeenCalledWith(
        'workflow.created',
        expect.objectContaining({ workflowId: WORKFLOW_ID })
      );
    });

    it('serializes steps and trigger_config to JSON', async () => {
      mockRepo.create.mockResolvedValueOnce(mockWorkflow);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.deletePattern.mockResolvedValue(undefined);

      const steps = [{ id: 's1', type: 'send_email', label: 'Send', config: {} }];
      const triggerConfig = { eventName: 'donation.created' };

      await service.createWorkflow(
        ORG_ID,
        { name: 'Test', trigger_type: 'event', steps, trigger_config: triggerConfig } as any,
        USER_ID
      );

      expect(mockRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          steps: JSON.stringify(steps),
          trigger_config: JSON.stringify(triggerConfig),
        }),
        USER_ID
      );
    });
  });

  describe('updateWorkflow', () => {
    it('updates and publishes workflow.updated', async () => {
      const updated = { ...mockWorkflow, name: 'New Name' };
      mockRepo.findById.mockResolvedValueOnce(mockWorkflow);
      mockRepo.update.mockResolvedValueOnce(updated);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.deletePattern.mockResolvedValue(undefined);

      const result = await service.updateWorkflow(
        ORG_ID,
        WORKFLOW_ID,
        { name: 'New Name' } as any,
        USER_ID
      );

      expect(result.name).toBe('New Name');
      expect(mockBus.publish).toHaveBeenCalledWith('workflow.updated', expect.any(Object));
    });

    it('throws NotFoundError when update returns null', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockWorkflow);
      mockRepo.update.mockResolvedValueOnce(null);

      await expect(
        service.updateWorkflow(ORG_ID, WORKFLOW_ID, { name: 'X' } as any, USER_ID)
      ).rejects.toThrow(NotFoundError);
    });

    it('serializes steps when provided', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockWorkflow);
      const steps = [{ id: 's1', type: 'delay', label: 'Wait', config: { duration: 1 } }];
      mockRepo.update.mockResolvedValueOnce({ ...mockWorkflow, steps });
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.deletePattern.mockResolvedValue(undefined);

      await service.updateWorkflow(ORG_ID, WORKFLOW_ID, { steps } as any, USER_ID);

      expect(mockRepo.update).toHaveBeenCalledWith(
        WORKFLOW_ID,
        expect.objectContaining({ steps: JSON.stringify(steps) })
      );
    });
  });

  describe('deleteWorkflow', () => {
    it('soft-deletes and publishes event', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockWorkflow);
      mockRepo.softDelete.mockResolvedValueOnce(true);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.deletePattern.mockResolvedValue(undefined);

      await service.deleteWorkflow(ORG_ID, WORKFLOW_ID, USER_ID);

      expect(mockRepo.softDelete).toHaveBeenCalledWith(WORKFLOW_ID);
      expect(mockBus.publish).toHaveBeenCalledWith(
        'workflow.deleted',
        expect.objectContaining({ workflowId: WORKFLOW_ID })
      );
    });

    it('throws NotFoundError when softDelete returns false', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockWorkflow);
      mockRepo.softDelete.mockResolvedValueOnce(false);

      await expect(service.deleteWorkflow(ORG_ID, WORKFLOW_ID, USER_ID)).rejects.toThrow(
        NotFoundError
      );
    });
  });

  describe('activateWorkflow', () => {
    it('activates a draft workflow', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockWorkflow);
      const activated = { ...mockWorkflow, status: 'active' };
      mockRepo.update.mockResolvedValueOnce(activated);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.deletePattern.mockResolvedValue(undefined);

      const result = await service.activateWorkflow(ORG_ID, WORKFLOW_ID, USER_ID);

      expect(mockRepo.update).toHaveBeenCalledWith(WORKFLOW_ID, { status: 'active' });
      expect(mockBus.publish).toHaveBeenCalledWith('workflow.activated', expect.any(Object));
    });

    it('returns workflow if already active', async () => {
      const activeWorkflow = { ...mockWorkflow, status: 'active' };
      mockRepo.findById.mockResolvedValueOnce(activeWorkflow);

      const result = await service.activateWorkflow(ORG_ID, WORKFLOW_ID, USER_ID);

      expect(result).toEqual(activeWorkflow);
      expect(mockRepo.update).not.toHaveBeenCalled();
    });

    it('throws BadRequestError for archived workflow', async () => {
      mockRepo.findById.mockResolvedValueOnce({ ...mockWorkflow, status: 'archived' });

      await expect(service.activateWorkflow(ORG_ID, WORKFLOW_ID, USER_ID)).rejects.toThrow(
        BadRequestError
      );
    });
  });

  describe('pauseWorkflow', () => {
    it('pauses an active workflow', async () => {
      const activeWorkflow = { ...mockWorkflow, status: 'active' };
      mockRepo.findById.mockResolvedValueOnce(activeWorkflow);
      const paused = { ...mockWorkflow, status: 'paused' };
      mockRepo.update.mockResolvedValueOnce(paused);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.deletePattern.mockResolvedValue(undefined);

      await service.pauseWorkflow(ORG_ID, WORKFLOW_ID, USER_ID);

      expect(mockRepo.update).toHaveBeenCalledWith(WORKFLOW_ID, { status: 'paused' });
      expect(mockBus.publish).toHaveBeenCalledWith('workflow.paused', expect.any(Object));
    });

    it('throws BadRequestError if workflow is not active', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockWorkflow); // status: 'draft'

      await expect(service.pauseWorkflow(ORG_ID, WORKFLOW_ID, USER_ID)).rejects.toThrow(
        BadRequestError
      );
    });
  });

  describe('triggerWorkflow', () => {
    it('creates run and enqueues step job', async () => {
      const activeWorkflow = { ...mockWorkflow, status: 'active' };
      mockRepo.findById.mockResolvedValueOnce(activeWorkflow);
      mockRunRepo.create.mockResolvedValueOnce(mockRun);
      mockRepo.incrementRunCount.mockResolvedValueOnce(undefined);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.deletePattern.mockResolvedValue(undefined);

      const result = await service.triggerWorkflow(ORG_ID, WORKFLOW_ID, CONTACT_ID, USER_ID);

      expect(result).toEqual(mockRun);
      expect(mockRunRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          workflow_id: WORKFLOW_ID,
          contact_id: CONTACT_ID,
          status: 'running',
          snapshot_steps: expect.any(String),
          snapshot_config: expect.any(String),
        })
      );
      expect(mockRepo.incrementRunCount).toHaveBeenCalledWith(WORKFLOW_ID);
      expect(mockQueues['workflow-steps'].add).toHaveBeenCalledWith(
        'execute-step',
        { runId: RUN_ID, stepIndex: 0 },
        { jobId: `step-${RUN_ID}-0` }
      );
    });

    it('throws BadRequestError if workflow is not active', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockWorkflow); // status: 'draft'

      await expect(
        service.triggerWorkflow(ORG_ID, WORKFLOW_ID, CONTACT_ID, USER_ID)
      ).rejects.toThrow(BadRequestError);
    });
  });

  describe('getWorkflowRuns', () => {
    it('verifies workflow exists then returns runs', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockWorkflow);
      const page = { data: [mockRun], pagination: { total: 1, page: 1, limit: 20 } };
      mockRunRepo.findByWorkflow.mockResolvedValueOnce(page);

      const result = await service.getWorkflowRuns(ORG_ID, WORKFLOW_ID, { page: 1, limit: 20 });

      expect(result.data).toHaveLength(1);
      expect(mockRunRepo.findByWorkflow).toHaveBeenCalledWith(WORKFLOW_ID, { page: 1, limit: 20 });
    });
  });

  describe('getTemplates', () => {
    it('returns workflow templates', () => {
      const templates = service.getTemplates();

      expect(Array.isArray(templates)).toBe(true);
      expect(templates).toHaveLength(1);
      expect(templates[0].id).toBe('welcome-series');
    });
  });

  describe('triggerWorkflow — execution limits', () => {
    it('rejects when daily limit is reached', async () => {
      const activeWorkflow = { ...mockWorkflow, status: 'active', maxRunsPerDay: 5 };
      mockRepo.findById.mockResolvedValueOnce(activeWorkflow);
      mockRunRepo.countRunsToday.mockResolvedValueOnce(5);

      await expect(
        service.triggerWorkflow(ORG_ID, WORKFLOW_ID, CONTACT_ID, USER_ID)
      ).rejects.toMatchObject({ code: 'WORKFLOW_DAILY_LIMIT' });
    });

    it('rejects when concurrent limit is reached', async () => {
      const activeWorkflow = { ...mockWorkflow, status: 'active', maxConcurrentRuns: 3 };
      mockRepo.findById.mockResolvedValueOnce(activeWorkflow);
      mockRunRepo.countActiveRuns.mockResolvedValueOnce(3);

      await expect(
        service.triggerWorkflow(ORG_ID, WORKFLOW_ID, CONTACT_ID, USER_ID)
      ).rejects.toMatchObject({ code: 'WORKFLOW_CONCURRENT_LIMIT' });
    });

    it('creates batch runs for multiple contactIds', async () => {
      const activeWorkflow = { ...mockWorkflow, status: 'active' };
      mockRepo.findById.mockResolvedValueOnce(activeWorkflow);
      let runIdx = 0;
      mockRunRepo.create.mockImplementation(async (data: any) => ({
        id: `run-${++runIdx}`,
        ...data,
      }));
      mockRepo.incrementRunCount.mockResolvedValueOnce(undefined);
      mockCache.deletePattern.mockResolvedValue(undefined);

      const contactIds = ['c1', 'c2', 'c3'];
      const result = await service.triggerWorkflow(ORG_ID, WORKFLOW_ID, CONTACT_ID, USER_ID, {
        contactIds,
      });

      expect(result.batchId).toBeDefined();
      expect(result.runCount).toBe(3);
      expect(mockRunRepo.create).toHaveBeenCalledTimes(3);
    });
  });

  describe('cancelRun', () => {
    it('cancels a running run', async () => {
      const run = { ...mockRun, organizationId: ORG_ID, status: 'running' };
      mockRunRepo.findById.mockResolvedValueOnce(run);
      mockRunRepo.cancelRun.mockResolvedValueOnce({ ...run, status: 'canceled' });

      const result = await service.cancelRun(ORG_ID, RUN_ID, USER_ID);
      expect(result.status).toBe('canceled');
      expect(mockRunRepo.cancelRun).toHaveBeenCalledWith(RUN_ID, USER_ID);
    });

    it('throws NotFoundError for wrong org', async () => {
      const run = { ...mockRun, organizationId: 'other-org', status: 'running' };
      mockRunRepo.findById.mockResolvedValueOnce(run);

      await expect(service.cancelRun(ORG_ID, RUN_ID, USER_ID)).rejects.toThrow(NotFoundError);
    });

    it('throws BadRequestError for completed run', async () => {
      const run = { ...mockRun, organizationId: ORG_ID, status: 'completed' };
      mockRunRepo.findById.mockResolvedValueOnce(run);

      await expect(service.cancelRun(ORG_ID, RUN_ID, USER_ID)).rejects.toThrow(BadRequestError);
    });

    it('throws NotFoundError for missing run', async () => {
      mockRunRepo.findById.mockResolvedValueOnce(null);

      await expect(service.cancelRun(ORG_ID, RUN_ID, USER_ID)).rejects.toThrow(NotFoundError);
    });
  });

  describe('duplicateWorkflow', () => {
    it('creates a draft copy with "(copy)" suffix', async () => {
      const original = {
        ...mockWorkflow,
        triggerType: 'event',
        triggerConfig: { event: 'donation.created' },
        steps: [{ id: 's1', type: 'send_email', label: 'Send', config: {} }],
        category: 'engagement',
        maxRunsPerDay: 100,
      };
      mockRepo.findById.mockResolvedValueOnce(original);
      const dup = { ...original, id: 'wf-copy', name: 'Welcome Series (copy)', status: 'draft' };
      mockRepo.create.mockResolvedValueOnce(dup);
      mockCache.deletePattern.mockResolvedValue(undefined);

      const result = await service.duplicateWorkflow(ORG_ID, WORKFLOW_ID, USER_ID);

      expect(result.name).toBe('Welcome Series (copy)');
      expect(result.status).toBe('draft');
      expect(mockRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Welcome Series (copy)',
          status: 'draft',
          organization_id: ORG_ID,
        }),
        USER_ID
      );
    });
  });

  describe('getRun', () => {
    it('returns run for correct org', async () => {
      const run = { ...mockRun, organizationId: ORG_ID };
      mockRunRepo.findById.mockResolvedValueOnce(run);

      const result = await service.getRun(ORG_ID, RUN_ID);
      expect(result.id).toBe(RUN_ID);
    });

    it('throws NotFoundError for wrong org', async () => {
      mockRunRepo.findById.mockResolvedValueOnce({ ...mockRun, organizationId: 'other-org' });

      await expect(service.getRun(ORG_ID, RUN_ID)).rejects.toThrow(NotFoundError);
    });

    it('throws NotFoundError for missing run', async () => {
      mockRunRepo.findById.mockResolvedValueOnce(null);

      await expect(service.getRun(ORG_ID, RUN_ID)).rejects.toThrow(NotFoundError);
    });
  });
});
