import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockDb = {
  insertInto: vi.fn(),
  selectFrom: vi.fn(),
};

vi.mock('../../../infrastructure/database/index.js', () => ({
  db: new Proxy(
    {},
    {
      get: (_, prop) => (mockDb as any)[prop],
    }
  ),
}));

import { csatService, ConflictError } from '../csat-service.js';

beforeEach(() => vi.clearAllMocks());

function mockInsertChain(result: unknown) {
  const chain = {
    values: vi.fn().mockReturnThis(),
    returningAll: vi.fn().mockReturnThis(),
    execute: vi.fn().mockResolvedValue([result]),
  };
  mockDb.insertInto.mockReturnValue(chain);
  return chain;
}

function mockSelectChain(result: unknown) {
  const chain = {
    selectAll: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    groupBy: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    executeTakeFirst: vi.fn().mockResolvedValue(result),
    execute: vi.fn().mockResolvedValue(Array.isArray(result) ? result : []),
  };
  mockDb.selectFrom.mockReturnValue(chain);
  return chain;
}

describe('csatService', () => {
  describe('submitSurvey', () => {
    it('inserts survey and returns it', async () => {
      const survey = {
        id: 'survey-1',
        ticket_id: 'ticket-1',
        user_id: 'user-1',
        rating: 5,
        comment: 'Great support!',
        created_at: new Date(),
      };
      mockInsertChain(survey);

      const result = await csatService.submitSurvey('ticket-1', 'user-1', 5, 'Great support!');
      expect(result).toEqual(survey);
      expect(mockDb.insertInto).toHaveBeenCalledWith('supportSatisfactionSurveys');
    });

    it('inserts survey with null comment when not provided', async () => {
      const survey = { id: 'survey-2', rating: 3, comment: null };
      const chain = mockInsertChain(survey);

      await csatService.submitSurvey('ticket-1', 'user-1', 3);

      const valuesArg = chain.values.mock.calls[0][0];
      expect(valuesArg.comment).toBeNull();
    });

    it('throws ConflictError on duplicate submission (23505)', async () => {
      const chain = {
        values: vi.fn().mockReturnThis(),
        returningAll: vi.fn().mockReturnThis(),
        execute: vi
          .fn()
          .mockRejectedValue(Object.assign(new Error('unique violation'), { code: '23505' })),
      };
      mockDb.insertInto.mockReturnValue(chain);

      await expect(csatService.submitSurvey('ticket-1', 'user-1', 4)).rejects.toThrow(
        ConflictError
      );
      await expect(csatService.submitSurvey('ticket-1', 'user-1', 4)).rejects.toThrow(
        'Survey already submitted for this ticket'
      );
    });

    it('re-throws non-duplicate errors', async () => {
      const chain = {
        values: vi.fn().mockReturnThis(),
        returningAll: vi.fn().mockReturnThis(),
        execute: vi.fn().mockRejectedValue(new Error('connection error')),
      };
      mockDb.insertInto.mockReturnValue(chain);

      await expect(csatService.submitSurvey('ticket-1', 'user-1', 4)).rejects.toThrow(
        'connection error'
      );
    });
  });

  describe('getSurveyForTicket', () => {
    it('returns survey when found', async () => {
      const survey = { id: 'survey-1', ticket_id: 'ticket-1', rating: 5 };
      mockSelectChain(survey);

      const result = await csatService.getSurveyForTicket('ticket-1');
      expect(result).toEqual(survey);
    });

    it('returns undefined when not found', async () => {
      mockSelectChain(undefined);

      const result = await csatService.getSurveyForTicket('nonexistent');
      expect(result).toBeUndefined();
    });
  });

  describe('getAggregateStats', () => {
    it('computes averages and distribution correctly', async () => {
      // Need three consecutive selectFrom calls:
      // 1. avg/count from surveys
      // 2. distribution groupBy
      // 3. total resolved tickets count
      let callCount = 0;

      const surveysChain = {
        selectAll: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        groupBy: vi.fn().mockReturnThis(),
        orderBy: vi.fn().mockReturnThis(),
        executeTakeFirst: vi.fn().mockResolvedValue({ avgRating: 4.2, totalSurveys: 10 }),
        execute: vi.fn().mockResolvedValue([
          { rating: 1, count: 1 },
          { rating: 3, count: 2 },
          { rating: 4, count: 3 },
          { rating: 5, count: 4 },
        ]),
      };

      const resolvedChain = {
        selectAll: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        groupBy: vi.fn().mockReturnThis(),
        orderBy: vi.fn().mockReturnThis(),
        executeTakeFirst: vi.fn().mockResolvedValue({ count: 20 }),
        execute: vi.fn().mockResolvedValue([]),
      };

      mockDb.selectFrom.mockImplementation((table: string) => {
        callCount++;
        if (callCount <= 2) return surveysChain;
        return resolvedChain;
      });

      const stats = await csatService.getAggregateStats();
      expect(stats.avgRating).toBe(4.2);
      expect(stats.totalSurveys).toBe(10);
      expect(stats.responseRate).toBe(50); // 10/20 * 100
      expect(stats.distribution).toEqual({ 1: 1, 2: 0, 3: 2, 4: 3, 5: 4 });
    });

    it('returns null avgRating when no surveys exist', async () => {
      const chain = {
        selectAll: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        groupBy: vi.fn().mockReturnThis(),
        orderBy: vi.fn().mockReturnThis(),
        executeTakeFirst: vi.fn().mockResolvedValue({ avgRating: null, totalSurveys: 0 }),
        execute: vi.fn().mockResolvedValue([]),
      };
      mockDb.selectFrom.mockReturnValue(chain);

      const stats = await csatService.getAggregateStats();
      expect(stats.avgRating).toBeNull();
      expect(stats.totalSurveys).toBe(0);
      expect(stats.distribution).toEqual({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 });
    });

    it('returns 0 responseRate when no resolved tickets', async () => {
      let callCount = 0;
      const chain = {
        selectAll: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        groupBy: vi.fn().mockReturnThis(),
        orderBy: vi.fn().mockReturnThis(),
        executeTakeFirst: vi.fn(),
        execute: vi.fn().mockResolvedValue([]),
      };

      chain.executeTakeFirst
        .mockResolvedValueOnce({ avgRating: 3.5, totalSurveys: 5 }) // surveys query
        .mockResolvedValueOnce({ count: 0 }); // resolved tickets

      mockDb.selectFrom.mockReturnValue(chain);

      const stats = await csatService.getAggregateStats();
      expect(stats.responseRate).toBe(0);
    });
  });
});
