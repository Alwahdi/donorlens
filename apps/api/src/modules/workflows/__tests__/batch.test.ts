import { describe, it, expect, vi, beforeEach } from 'vitest';
import { WorkflowService } from '../service.js';
import { NotFoundError } from '../../../infrastructure/errors/index.js';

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

vi.mock('../templates.js', () => ({
  workflowTemplates: [],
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

import { workflowRepository } from '../repositories/workflow.repository.js';
import { workflowRunRepository } from '../repositories/workflow-run.repository.js';
import { queues } from '../../../infrastructure/jobs/queues.js';

const mockRepo = workflowRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockRunRepo = workflowRunRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockQueues = queues as unknown as Record<string, Record<string, ReturnType<typeof vi.fn>>>;

const ORG_ID = 'org-batch-123';
const USER_ID = 'user-456';
const WORKFLOW_ID = 'wf-batch-789';

const makeWorkflow = (overrides: any = {}) => ({
  id: WORKFLOW_ID,
  organizationId: ORG_ID,
  organization_id: ORG_ID,
  name: 'Batch Workflow',
  status: 'active',
  steps: JSON.stringify([
    { id: 's1', type: 'send_email', label: 'Email', config: { subject: 'Hi' } },
  ]),
  trigger_type: 'manual',
  trigger_config: '{}',
  approval_required: false,
  retry_policy: JSON.stringify({ maxAttempts: 3, backoff: 'exponential', initialDelayMs: 1000 }),
  on_failure_steps: null,
  max_runs_per_day: null,
  max_concurrent_runs: null,
  ...overrides,
});

describe('Batch Fan-Out', () => {
  let service: WorkflowService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new WorkflowService();
  });

  it('should create N runs for N contactIds', async () => {
    const workflow = makeWorkflow();
    mockRepo.findById.mockResolvedValue(workflow);
    mockRunRepo.countRunsToday.mockResolvedValue(0);
    mockRunRepo.countActiveRuns.mockResolvedValue(0);

    let createCount = 0;
    mockRunRepo.create.mockImplementation(async (data: any) => ({
      id: `run-${++createCount}`,
      ...data,
    }));

    const contactIds = ['c1', 'c2', 'c3'];
    const result = await service.triggerWorkflow(ORG_ID, WORKFLOW_ID, 'c1', USER_ID, {
      contactIds,
    });

    expect(result.batchId).toBeDefined();
    expect(result.runCount).toBe(3);
    expect(result.runs).toHaveLength(3);
    expect(mockRunRepo.create).toHaveBeenCalledTimes(3);
  });

  it('should share the same batchId across all runs', async () => {
    const workflow = makeWorkflow();
    mockRepo.findById.mockResolvedValue(workflow);
    mockRunRepo.countRunsToday.mockResolvedValue(0);
    mockRunRepo.countActiveRuns.mockResolvedValue(0);

    const createdRuns: any[] = [];
    mockRunRepo.create.mockImplementation(async (data: any) => {
      const run = { id: `run-${createdRuns.length + 1}`, ...data };
      createdRuns.push(run);
      return run;
    });

    await service.triggerWorkflow(ORG_ID, WORKFLOW_ID, 'c1', USER_ID, {
      contactIds: ['c1', 'c2'],
    });

    expect(createdRuns[0].batch_id).toBeDefined();
    expect(createdRuns[0].batch_id).toBe(createdRuns[1].batch_id);
  });

  it('should enqueue one step job per run in batch', async () => {
    const workflow = makeWorkflow();
    mockRepo.findById.mockResolvedValue(workflow);
    mockRunRepo.countRunsToday.mockResolvedValue(0);
    mockRunRepo.countActiveRuns.mockResolvedValue(0);

    let runIdx = 0;
    mockRunRepo.create.mockImplementation(async (data: any) => ({
      id: `run-${++runIdx}`,
      ...data,
    }));

    await service.triggerWorkflow(ORG_ID, WORKFLOW_ID, 'c1', USER_ID, {
      contactIds: ['c1', 'c2', 'c3'],
    });

    expect(mockQueues['workflow-steps'].add).toHaveBeenCalledTimes(3);
  });

  it('should snapshot steps into each batch run', async () => {
    const workflow = makeWorkflow();
    mockRepo.findById.mockResolvedValue(workflow);
    mockRunRepo.countRunsToday.mockResolvedValue(0);
    mockRunRepo.countActiveRuns.mockResolvedValue(0);

    const createdRuns: any[] = [];
    mockRunRepo.create.mockImplementation(async (data: any) => {
      createdRuns.push(data);
      return { id: `run-${createdRuns.length}`, ...data };
    });

    await service.triggerWorkflow(ORG_ID, WORKFLOW_ID, 'c1', USER_ID, {
      contactIds: ['c1', 'c2'],
    });

    for (const run of createdRuns) {
      expect(run.snapshot_steps).toBeDefined();
      const parsed = JSON.parse(run.snapshot_steps);
      expect(parsed).toHaveLength(1);
      expect(parsed[0].type).toBe('send_email');
    }
  });
});

describe('Batch Status', () => {
  let service: WorkflowService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new WorkflowService();
  });

  it('should return aggregated batch status', async () => {
    const batchId = 'batch-abc';
    mockRunRepo.findByBatchId.mockResolvedValue([
      { id: 'r1', organizationId: ORG_ID, status: 'completed' },
      { id: 'r2', organizationId: ORG_ID, status: 'running' },
      { id: 'r3', organizationId: ORG_ID, status: 'failed' },
    ]);

    const result = await service.getBatchStatus(ORG_ID, batchId);
    expect(result.batchId).toBe(batchId);
    expect(result.totalRuns).toBe(3);
    expect(result.statusCounts).toEqual({
      completed: 1,
      running: 1,
      failed: 1,
    });
  });

  it('should throw NotFoundError for empty batch', async () => {
    mockRunRepo.findByBatchId.mockResolvedValue([]);
    await expect(service.getBatchStatus(ORG_ID, 'no-batch')).rejects.toThrow(NotFoundError);
  });

  it('should throw NotFoundError for wrong org', async () => {
    mockRunRepo.findByBatchId.mockResolvedValue([
      { id: 'r1', organizationId: 'other-org', status: 'running' },
    ]);
    await expect(service.getBatchStatus(ORG_ID, 'batch-xyz')).rejects.toThrow(NotFoundError);
  });
});
