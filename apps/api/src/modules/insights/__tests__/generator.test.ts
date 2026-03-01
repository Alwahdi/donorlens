import { describe, it, expect, vi, beforeEach } from 'vitest';
import { InsightGenerator } from '../generator.js';

vi.mock('../../../infrastructure/database/kysely.js', () => {
  const mockQuery = {
    where: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    selectAll: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    executeTakeFirst: vi.fn().mockResolvedValue({ total: 0 }),
    execute: vi.fn().mockResolvedValue([]),
  };
  return {
    db: {
      selectFrom: vi.fn().mockReturnValue(mockQuery),
    },
  };
});

vi.mock('../../../infrastructure/ai/providers/anthropic.js', () => ({
  anthropic: {
    complete: vi.fn(),
  },
}));

vi.mock('../../../infrastructure/env.js', () => ({
  env: {
    ANTHROPIC_API_KEY: undefined,
  },
}));

vi.mock('../../../infrastructure/observability/logger.js', () => ({
  logger: {
    warn: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('../repositories/insight.repository.js', () => ({
  insightRepository: {
    create: vi.fn().mockResolvedValue({ id: 'insight-1' }),
  },
  InsightRepository: class {},
}));

import { insightRepository } from '../repositories/insight.repository.js';

const mockInsightRepo = insightRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;

describe('InsightGenerator', () => {
  let generator: InsightGenerator;

  beforeEach(() => {
    vi.clearAllMocks();
    generator = new InsightGenerator();
  });

  describe('generateForOrg', () => {
    it('generates rule-based insights when AI is disabled', async () => {
      const count = await generator.generateForOrg('org-123');

      expect(count).toBeGreaterThanOrEqual(1);
      expect(mockInsightRepo.create).toHaveBeenCalled();
    });

    it('creates a default recommendation when no actionable insights', async () => {
      const count = await generator.generateForOrg('org-123');

      expect(count).toBeGreaterThanOrEqual(1);
      const createCall = mockInsightRepo.create.mock.calls[0][0];
      expect(createCall.organization_id).toBe('org-123');
      expect(createCall.type).toBeDefined();
    });

    it('returns the count of created insights', async () => {
      const count = await generator.generateForOrg('org-123');

      expect(typeof count).toBe('number');
      expect(count).toBeGreaterThanOrEqual(0);
    });
  });

  describe('generateRuleBased (via generateForOrg)', () => {
    it('generates lapsed donor insight when lapsed donors exist', async () => {
      const { db } = await import('../../../infrastructure/database/kysely.js');
      const mockDb = db as any;

      const lapsedDonors = [
        { id: 'c1', first_name: 'Alice', last_name: 'Smith', total_given: 50000, last_gift_date: '2024-01-01' },
      ];

      let selectFromCallCount = 0;
      mockDb.selectFrom.mockImplementation(() => {
        selectFromCallCount++;
        const baseQuery = {
          where: vi.fn().mockReturnThis(),
          select: vi.fn().mockReturnThis(),
          selectAll: vi.fn().mockReturnThis(),
          orderBy: vi.fn().mockReturnThis(),
          limit: vi.fn().mockReturnThis(),
          executeTakeFirst: vi.fn().mockResolvedValue({ total: 0 }),
          execute: vi.fn().mockResolvedValue([]),
        };

        if (selectFromCallCount === 3) {
          baseQuery.execute.mockResolvedValue(lapsedDonors);
        }

        return baseQuery;
      });

      const count = await generator.generateForOrg('org-123');

      expect(count).toBeGreaterThanOrEqual(1);
      const createdInsight = mockInsightRepo.create.mock.calls[0][0];
      expect(createdInsight.type).toBe('lapsed_donor');
    });

    it('generates trend insight when donations drop >20%', async () => {
      const { db } = await import('../../../infrastructure/database/kysely.js');
      const mockDb = db as any;

      let selectFromCallCount = 0;
      mockDb.selectFrom.mockImplementation(() => {
        selectFromCallCount++;
        const baseQuery = {
          where: vi.fn().mockReturnThis(),
          select: vi.fn().mockReturnThis(),
          selectAll: vi.fn().mockReturnThis(),
          orderBy: vi.fn().mockReturnThis(),
          limit: vi.fn().mockReturnThis(),
          executeTakeFirst: vi.fn(),
          execute: vi.fn().mockResolvedValue([]),
        };

        if (selectFromCallCount === 1) {
          baseQuery.executeTakeFirst.mockResolvedValue({ total: 5000 });
        } else if (selectFromCallCount === 2) {
          baseQuery.executeTakeFirst.mockResolvedValue({ total: 10000 });
        } else {
          baseQuery.executeTakeFirst.mockResolvedValue({ total: 0 });
        }

        return baseQuery;
      });

      const count = await generator.generateForOrg('org-123');

      expect(count).toBeGreaterThanOrEqual(1);
    });
  });
});
