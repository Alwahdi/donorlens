import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../repositories/feedback.repository.js', () => ({
  insertFeedback: vi.fn(),
  getFeedbackByMessage: vi.fn(),
  deleteFeedback: vi.fn(),
  getFeedbackMetrics: vi.fn(),
}));

vi.mock('../repositories/telemetry.repository.js', () => ({
  insertTelemetry: vi.fn(),
  getToolMetrics: vi.fn(),
  getRecentByUser: vi.fn(),
  getTotalCalls: vi.fn(),
}));

vi.mock('../repositories/attribution.repository.js', () => ({
  insertAttribution: vi.fn(),
  getAttributionMetrics: vi.fn(),
  getOverviewRevenue: vi.fn(),
}));

vi.mock('../repositories/experiment.repository.js', () => ({
  createExperiment: vi.fn(),
  getExperimentById: vi.fn(),
  listExperiments: vi.fn(),
  getRunningExperiments: vi.fn(),
  updateExperiment: vi.fn(),
  deleteExperiment: vi.fn(),
  getAssignment: vi.fn(),
  createAssignment: vi.fn(),
  getVariantCounts: vi.fn(),
}));

vi.mock('../../../infrastructure/cache/redis.js', () => ({
  cache: { getOrSet: vi.fn() },
}));

vi.mock('../../../infrastructure/observability/logger.js', () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock('../../../infrastructure/database/kysely.js', () => ({
  db: {
    selectFrom: vi.fn(() => ({
      innerJoin: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      executeTakeFirst: vi
        .fn()
        .mockResolvedValue({
          score: 0,
          successCount: 0,
          total: 0,
          avgDuration: 0,
          revenue: 0,
          count: 0,
        }),
      executeTakeFirstOrThrow: vi.fn().mockResolvedValue({ count: 0 }),
    })),
  },
}));

import * as feedbackRepo from '../repositories/feedback.repository.js';
import * as telemetryRepo from '../repositories/telemetry.repository.js';
import * as attributionRepo from '../repositories/attribution.repository.js';
import * as experimentRepo from '../repositories/experiment.repository.js';
import { cache } from '../../../infrastructure/cache/redis.js';
import { logger } from '../../../infrastructure/observability/logger.js';

const mockFeedback = feedbackRepo as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockTelemetry = telemetryRepo as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockAttribution = attributionRepo as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockExperiment = experimentRepo as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockCache = cache as unknown as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'org-1';
const USER_ID = 'user-1';

describe('ai-analytics service', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('feedback', () => {
    it('submitFeedback delegates to repo', async () => {
      const feedback = { id: 'f1', rating: 'positive' };
      mockFeedback.insertFeedback.mockResolvedValue(feedback);
      const { submitFeedback } = await import('../service.js');
      const result = await submitFeedback(ORG_ID, USER_ID, {
        messageId: 'm1',
        rating: 'positive',
      } as any);
      expect(result).toEqual(feedback);
    });

    it('getFeedback delegates to repo', async () => {
      mockFeedback.getFeedbackByMessage.mockResolvedValue({ id: 'f1' });
      const { getFeedback } = await import('../service.js');
      const result = await getFeedback('m1', USER_ID);
      expect(result).toEqual({ id: 'f1' });
    });

    it('deleteFeedback delegates to repo', async () => {
      mockFeedback.deleteFeedback.mockResolvedValue(undefined);
      const { deleteFeedback } = await import('../service.js');
      await deleteFeedback('f1', ORG_ID);
      expect(mockFeedback.deleteFeedback).toHaveBeenCalledWith('f1', ORG_ID);
    });
  });

  describe('telemetry', () => {
    it('recordToolCall delegates to repo', async () => {
      mockTelemetry.insertTelemetry.mockResolvedValue(undefined);
      const { recordToolCall } = await import('../service.js');
      await recordToolCall({ toolName: 'search', organizationId: ORG_ID } as any);
      expect(mockTelemetry.insertTelemetry).toHaveBeenCalled();
    });

    it('recordToolCall swallows errors', async () => {
      mockTelemetry.insertTelemetry.mockRejectedValue(new Error('DB error'));
      const { recordToolCall } = await import('../service.js');
      await expect(
        recordToolCall({ toolName: 'search', organizationId: ORG_ID } as any)
      ).resolves.toBeUndefined();
      expect((logger as any).warn).toHaveBeenCalled();
    });
  });

  describe('attribution', () => {
    it('attributeOutcome delegates', async () => {
      mockAttribution.insertAttribution.mockResolvedValue({ id: 'a1' });
      const { attributeOutcome } = await import('../service.js');
      await attributeOutcome({ organizationId: ORG_ID } as any);
      expect(mockAttribution.insertAttribution).toHaveBeenCalled();
    });

    it('findRecentToolCalls uses default window', async () => {
      mockTelemetry.getRecentByUser.mockResolvedValue([]);
      const { findRecentToolCalls } = await import('../service.js');
      await findRecentToolCalls(ORG_ID, USER_ID);
      expect(mockTelemetry.getRecentByUser).toHaveBeenCalledWith(ORG_ID, USER_ID, 72);
    });

    it('findRecentToolCalls accepts custom window', async () => {
      mockTelemetry.getRecentByUser.mockResolvedValue([]);
      const { findRecentToolCalls } = await import('../service.js');
      await findRecentToolCalls(ORG_ID, USER_ID, 24);
      expect(mockTelemetry.getRecentByUser).toHaveBeenCalledWith(ORG_ID, USER_ID, 24);
    });
  });

  describe('experiments', () => {
    it('createExperiment delegates', async () => {
      mockExperiment.createExperiment.mockResolvedValue({ id: 'exp-1' });
      const { createExperiment } = await import('../service.js');
      await createExperiment(ORG_ID, { name: 'Test', experimentType: 'ab' } as any);
      expect(mockExperiment.createExperiment).toHaveBeenCalledWith(
        expect.objectContaining({ organizationId: ORG_ID })
      );
    });

    it('updateExperiment sets startedAt for running status', async () => {
      mockExperiment.updateExperiment.mockResolvedValue({ id: 'exp-1' });
      const { updateExperiment } = await import('../service.js');
      await updateExperiment('exp-1', { status: 'running' } as any);
      expect(mockExperiment.updateExperiment).toHaveBeenCalledWith(
        'exp-1',
        expect.objectContaining({ status: 'running', startedAt: expect.any(Date) })
      );
    });

    it('updateExperiment sets endedAt for completed status', async () => {
      mockExperiment.updateExperiment.mockResolvedValue({ id: 'exp-1' });
      const { updateExperiment } = await import('../service.js');
      await updateExperiment('exp-1', { status: 'completed' } as any);
      expect(mockExperiment.updateExperiment).toHaveBeenCalledWith(
        'exp-1',
        expect.objectContaining({ endedAt: expect.any(Date) })
      );
    });

    it('deleteExperiment delegates', async () => {
      mockExperiment.deleteExperiment.mockResolvedValue(undefined);
      const { deleteExperiment } = await import('../service.js');
      await deleteExperiment('exp-1');
      expect(mockExperiment.deleteExperiment).toHaveBeenCalledWith('exp-1');
    });

    it('listExperiments delegates', async () => {
      mockExperiment.listExperiments.mockResolvedValue([]);
      const { listExperiments } = await import('../service.js');
      await listExperiments(ORG_ID, 'running');
      expect(mockExperiment.listExperiments).toHaveBeenCalledWith(ORG_ID, 'running');
    });

    it('resolveExperiment returns null when no running experiments', async () => {
      mockExperiment.getRunningExperiments.mockResolvedValue([]);
      const { resolveExperiment } = await import('../service.js');
      const result = await resolveExperiment(USER_ID, ORG_ID);
      expect(result).toBeNull();
    });

    it('resolveExperiment returns existing assignment', async () => {
      const exp = { id: 'exp-1', variants: [{ id: 'v1', weight: 1, config: { model: 'a' } }] };
      mockExperiment.getRunningExperiments.mockResolvedValue([exp]);
      mockExperiment.getAssignment.mockResolvedValue({ variantId: 'v1' });
      const { resolveExperiment } = await import('../service.js');
      const result = await resolveExperiment(USER_ID, ORG_ID);
      expect(result).toEqual({ experimentId: 'exp-1', variantId: 'v1', config: { model: 'a' } });
    });

    it('resolveExperiment creates new assignment', async () => {
      const exp = {
        id: 'exp-1',
        variants: [
          { id: 'v1', weight: 50 },
          { id: 'v2', weight: 50 },
        ],
      };
      mockExperiment.getRunningExperiments.mockResolvedValue([exp]);
      mockExperiment.getAssignment.mockResolvedValue(null);
      mockExperiment.createAssignment.mockResolvedValue({ variantId: 'v1' });
      const { resolveExperiment } = await import('../service.js');
      const result = await resolveExperiment(USER_ID, ORG_ID);
      expect(mockExperiment.createAssignment).toHaveBeenCalled();
      expect(result).toBeDefined();
    });

    it('getExperimentResults throws when experiment not found', async () => {
      mockExperiment.getExperimentById.mockResolvedValue(null);
      const { getExperimentResults } = await import('../service.js');
      await expect(getExperimentResults('bad')).rejects.toThrow('not found');
    });

    it('getExperimentResults returns variant results', async () => {
      mockExperiment.getExperimentById.mockResolvedValue({
        id: 'exp-1',
        minSampleSize: 100,
        variants: [{ id: 'v1', name: 'Control', weight: 50 }],
      });
      mockExperiment.getVariantCounts.mockResolvedValue({ v1: 50 });
      const { getExperimentResults } = await import('../service.js');
      const result = await getExperimentResults('exp-1');
      expect(result.experimentId).toBe('exp-1');
      expect(result.variants).toHaveLength(1);
      expect(result.isSignificant).toBe(false);
    });
  });

  describe('analytics', () => {
    it('getToolMetrics delegates', async () => {
      mockTelemetry.getToolMetrics.mockResolvedValue([]);
      const { getToolMetrics } = await import('../service.js');
      await getToolMetrics(ORG_ID);
      expect(mockTelemetry.getToolMetrics).toHaveBeenCalledWith(ORG_ID, undefined, undefined);
    });

    it('getAttributionMetrics delegates', async () => {
      mockAttribution.getAttributionMetrics.mockResolvedValue([]);
      const { getAttributionMetrics } = await import('../service.js');
      await getAttributionMetrics(ORG_ID);
      expect(mockAttribution.getAttributionMetrics).toHaveBeenCalledWith(
        ORG_ID,
        undefined,
        undefined
      );
    });

    it('getFeedbackMetrics delegates', async () => {
      mockFeedback.getFeedbackMetrics.mockResolvedValue({ avgRating: 4.5 });
      const { getFeedbackMetrics } = await import('../service.js');
      const result = await getFeedbackMetrics(ORG_ID);
      expect(result.avgRating).toBe(4.5);
    });
  });
});
