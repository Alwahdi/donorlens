import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ReportService } from '../service.js';
import { BadRequestError, NotFoundError } from '../../../infrastructure/errors/index.js';

vi.mock('../../../infrastructure/database/kysely.js', () => ({ db: {} }));

vi.mock('../../../infrastructure/cache/redis.js', () => ({
  cache: {
    get: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
    getOrSet: vi.fn(),
    clear: vi.fn(),
    deletePattern: vi.fn(),
  },
}));

vi.mock('../../../infrastructure/jobs/queues.js', () => ({
  queues: { reports: { add: vi.fn() } },
}));

vi.mock('../runners/runner.registry.js', () => ({
  runnerRegistry: new Map([
    [
      'top_donors',
      class {
        async run() {
          return { rows: [{ rank: 1 }], summary: { count: 1 }, columns: [] };
        }
      },
    ],
    [
      'lybunt',
      class {
        async run() {
          return { rows: [], summary: { count: 0 }, columns: [] };
        }
      },
    ],
  ]),
}));

vi.mock('../exporters/base-exporter.js', () => ({
  getExporter: vi.fn(),
}));

vi.mock('../repositories/report-definition.repository.js', () => ({
  reportDefinitionRepository: {
    findPaginated: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    softDelete: vi.fn(),
  },
}));

vi.mock('../repositories/report-run.repository.js', () => ({
  reportRunRepository: {
    create: vi.fn(),
    findById: vi.fn(),
    updateStatus: vi.fn(),
    findPaginated: vi.fn(),
  },
}));

vi.mock('../repositories/report-schedule.repository.js', () => ({
  reportScheduleRepository: {
    create: vi.fn(),
    findActive: vi.fn(),
    deactivate: vi.fn(),
  },
}));

import { cache } from '../../../infrastructure/cache/redis.js';
import { queues } from '../../../infrastructure/jobs/queues.js';
import { runnerRegistry } from '../runners/runner.registry.js';
import { getExporter } from '../exporters/base-exporter.js';
import { reportDefinitionRepository } from '../repositories/report-definition.repository.js';
import { reportRunRepository } from '../repositories/report-run.repository.js';
import { reportScheduleRepository } from '../repositories/report-schedule.repository.js';

const mockRunRepo = reportRunRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockDefRepo = reportDefinitionRepository as unknown as Record<
  string,
  ReturnType<typeof vi.fn>
>;
const mockSchedRepo = reportScheduleRepository as unknown as Record<
  string,
  ReturnType<typeof vi.fn>
>;
const mockCache = cache as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockQueues = queues as any;

const ORG_ID = 'org-test-123';
const USER_ID = 'user-test-456';

describe('ReportService', () => {
  let service: ReportService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ReportService();
  });

  // ── enqueueReport ──────────────────────────────────────────────────────────

  describe('enqueueReport', () => {
    it('creates a run and enqueues a job for a known report type', async () => {
      const run = { id: 'run-1', reportType: 'top_donors', status: 'pending' };
      mockRunRepo.create.mockResolvedValue(run);

      const result = await service.enqueueReport(
        ORG_ID,
        { reportType: 'top_donors', parameters: { limit: 1000 }, formats: [] },
        USER_ID
      );

      expect(mockRunRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: ORG_ID,
          reportType: 'top_donors',
          triggeredBy: 'manual',
        })
      );
      expect(mockQueues.reports.add).toHaveBeenCalledWith(
        'run-report',
        expect.objectContaining({
          runId: 'run-1',
          organizationId: ORG_ID,
          reportType: 'top_donors',
        }),
        expect.objectContaining({ priority: 1 })
      );
      expect(result).toEqual(run);
    });

    it('uses priority 5 for scheduled runs', async () => {
      mockRunRepo.create.mockResolvedValue({ id: 'run-2' });
      await service.enqueueReport(
        ORG_ID,
        { reportType: 'lybunt', parameters: { limit: 1000 }, formats: [] },
        USER_ID,
        'schedule'
      );
      expect(mockQueues.reports.add).toHaveBeenCalledWith(
        'run-report',
        expect.any(Object),
        expect.objectContaining({ priority: 5 })
      );
    });

    it('throws BadRequestError for unknown report types', async () => {
      await expect(
        service.enqueueReport(
          ORG_ID,
          { reportType: 'nonexistent', parameters: { limit: 1000 } } as any,
          USER_ID
        )
      ).rejects.toThrow(BadRequestError);
    });

    it('resolves report type from definition when no reportType in dto', async () => {
      mockDefRepo.findById.mockResolvedValue({ reportType: 'top_donors' });
      mockRunRepo.create.mockResolvedValue({ id: 'run-3' });
      await service.enqueueReport(
        ORG_ID,
        { definitionId: 'def-1', parameters: { limit: 1000 } } as any,
        USER_ID
      );
      expect(mockDefRepo.findById).toHaveBeenCalledWith('def-1');
      expect(mockRunRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ reportType: 'top_donors' })
      );
    });

    it('throws NotFoundError when definition not found', async () => {
      mockDefRepo.findById.mockResolvedValue(undefined);
      await expect(
        service.enqueueReport(
          ORG_ID,
          { definitionId: 'bad-id', parameters: { limit: 1000 } } as any,
          USER_ID
        )
      ).rejects.toThrow(NotFoundError);
    });
  });

  // ── executeReport ──────────────────────────────────────────────────────────

  describe('executeReport', () => {
    it('runs the report and updates status to completed', async () => {
      await service.executeReport('run-1', ORG_ID, 'top_donors', {});

      expect(mockRunRepo.updateStatus).toHaveBeenCalledWith(
        'run-1',
        'running',
        expect.objectContaining({ startedAt: expect.any(Date) })
      );
      expect(mockRunRepo.updateStatus).toHaveBeenCalledWith(
        'run-1',
        'completed',
        expect.objectContaining({
          resultRows: 1,
          completedAt: expect.any(Date),
          durationMs: expect.any(Number),
        })
      );
      expect(mockCache.set).toHaveBeenCalledWith('report:result:run-1', expect.any(Object), 3600);
    });

    it('updates status to failed when runner throws', async () => {
      const failRegistry = new Map([
        [
          'top_donors',
          class {
            async run() {
              throw new Error('DB timeout');
            }
          },
        ],
      ]);
      vi.mocked(runnerRegistry).clear();
      for (const [k, v] of failRegistry) (runnerRegistry as any).set(k, v);

      await expect(service.executeReport('run-x', ORG_ID, 'top_donors', {})).rejects.toThrow(
        'DB timeout'
      );
      expect(mockRunRepo.updateStatus).toHaveBeenCalledWith(
        'run-x',
        'failed',
        expect.objectContaining({ errorMessage: 'DB timeout' })
      );
    });

    it('throws BadRequestError for unknown runner', async () => {
      await expect(service.executeReport('run-y', ORG_ID, 'bogus', {})).rejects.toThrow(
        BadRequestError
      );
    });
  });

  // ── getExport ──────────────────────────────────────────────────────────────

  describe('getExport', () => {
    it('returns buffer with correct content type for CSV', async () => {
      const buf = Buffer.from('col1,col2');
      mockRunRepo.findById.mockResolvedValue({ status: 'completed', reportType: 'top_donors' });
      mockCache.get.mockResolvedValue({ rows: [], columns: [], summary: {} });
      vi.mocked(getExporter).mockResolvedValue({ export: vi.fn().mockResolvedValue(buf) });

      const result = await service.getExport(ORG_ID, 'run-1', 'csv');
      expect(result.contentType).toBe('text/csv');
      expect(result.buffer).toEqual(buf);
      expect(result.filename).toMatch(/^donorLens-report-.+\.csv$/);
    });

    it('throws when report is not completed', async () => {
      mockRunRepo.findById.mockResolvedValue({ status: 'running' });
      await expect(service.getExport(ORG_ID, 'run-1', 'csv')).rejects.toThrow(BadRequestError);
    });

    it('throws when cached result is expired', async () => {
      mockRunRepo.findById.mockResolvedValue({ status: 'completed' });
      mockCache.get.mockResolvedValue(null);
      await expect(service.getExport(ORG_ID, 'run-1', 'csv')).rejects.toThrow('expired');
    });
  });

  // ── CRUD pass-through methods ──────────────────────────────────────────────

  describe('listDefinitions', () => {
    it('delegates to repository', async () => {
      const page = { data: [], pagination: { total: 0, page: 1, limit: 20, totalPages: 0 } };
      mockDefRepo.findPaginated.mockResolvedValue(page);
      const result = await service.listDefinitions(ORG_ID, { page: 1, limit: 20 });
      expect(mockDefRepo.findPaginated).toHaveBeenCalledWith(ORG_ID, 1, 20);
      expect(result).toEqual(page);
    });
  });

  describe('createDefinition', () => {
    it('delegates to repository', async () => {
      const def = { id: 'def-1', name: 'My Report' };
      mockDefRepo.create.mockResolvedValue(def);
      const result = await service.createDefinition(
        ORG_ID,
        { name: 'My Report', reportType: 'top_donors' } as any,
        USER_ID
      );
      expect(result).toEqual(def);
    });
  });

  describe('deleteDefinition', () => {
    it('soft-deletes via repository', async () => {
      await service.deleteDefinition(ORG_ID, 'def-1', USER_ID);
      expect(mockDefRepo.softDelete).toHaveBeenCalledWith('def-1', ORG_ID, USER_ID);
    });
  });

  describe('listRuns', () => {
    it('delegates to repository with filters', async () => {
      mockRunRepo.findPaginated.mockResolvedValue({ data: [], pagination: {} });
      await service.listRuns(ORG_ID, {
        page: 1,
        limit: 10,
        reportType: 'lybunt',
        status: 'completed',
      });
      expect(mockRunRepo.findPaginated).toHaveBeenCalledWith(ORG_ID, {
        page: 1,
        limit: 10,
        reportType: 'lybunt',
        status: 'completed',
      });
    });
  });

  describe('listSchedules', () => {
    it('returns active schedules', async () => {
      mockSchedRepo.findActive.mockResolvedValue([]);
      const result = await service.listSchedules(ORG_ID);
      expect(mockSchedRepo.findActive).toHaveBeenCalledWith(ORG_ID);
      expect(result).toEqual([]);
    });
  });

  describe('createSchedule', () => {
    it('computes next run date and creates schedule', async () => {
      const schedule = { id: 'sched-1' };
      mockSchedRepo.create.mockResolvedValue(schedule);
      const result = await service.createSchedule(
        ORG_ID,
        {
          definitionId: 'def-1',
          name: 'Weekly LYBUNT',
          cronExpression: '0 9 * * 1',
          timezone: 'America/New_York',
          formats: ['csv'],
          recipientEmails: ['test@example.com'],
        } as any,
        USER_ID
      );
      expect(mockSchedRepo.create).toHaveBeenCalledWith(
        ORG_ID,
        expect.any(Object),
        expect.any(Date),
        USER_ID
      );
      expect(result).toEqual(schedule);
    });
  });

  describe('deleteSchedule', () => {
    it('deactivates the schedule', async () => {
      await service.deleteSchedule(ORG_ID, 'sched-1');
      expect(mockSchedRepo.deactivate).toHaveBeenCalledWith('sched-1', ORG_ID);
    });
  });
});
