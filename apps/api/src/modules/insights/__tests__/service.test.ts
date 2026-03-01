import { describe, it, expect, vi, beforeEach } from 'vitest';
import { InsightService } from '../service.js';
import { NotFoundError } from '../../../infrastructure/errors/index.js';

vi.mock('../repositories/insight.repository.js', () => ({
  insightRepository: {
    findPaginated: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    markRead: vi.fn(),
    markDismissed: vi.fn(),
    markActionTaken: vi.fn(),
    countUnread: vi.fn(),
  },
  InsightRepository: class {},
}));

vi.mock('../generator.js', () => ({
  insightGenerator: {
    generateForOrg: vi.fn(),
  },
  InsightGenerator: class {},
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

import { insightRepository } from '../repositories/insight.repository.js';
import { insightGenerator } from '../generator.js';
import { cache } from '../../../infrastructure/cache/redis.js';
import { eventBus } from '../../../infrastructure/events/bus.js';

const mockRepo = insightRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockGenerator = insightGenerator as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockCache = cache as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockBus = eventBus as unknown as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'org-test-123';
const INSIGHT_ID = 'insight-test-789';

const mockInsight = {
  id: INSIGHT_ID,
  organizationId: ORG_ID,
  type: 'lapsed_donor',
  title: '5 lapsed donors detected',
  summary: 'Consider re-engagement.',
  severity: 'warning',
  isRead: false,
  isDismissed: false,
};

describe('InsightService', () => {
  let service: InsightService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new InsightService(insightRepository as any, insightGenerator as any);
  });

  describe('listInsights', () => {
    it('caches results with 2-minute TTL', async () => {
      const page = { data: [mockInsight], pagination: { total: 1, page: 1, limit: 20 } };
      mockCache.getOrSet.mockResolvedValueOnce(page);

      await service.listInsights(ORG_ID, { page: 1, limit: 20 });

      expect(mockCache.getOrSet).toHaveBeenCalledWith(
        expect.stringContaining(`insights:list:${ORG_ID}`),
        expect.any(Function),
        120
      );
    });

    it('includes filter parameters in cache key', async () => {
      mockCache.getOrSet.mockResolvedValueOnce({ data: [], pagination: {} });

      await service.listInsights(ORG_ID, { type: 'lapsed_donor', severity: 'warning' });

      expect(mockCache.getOrSet).toHaveBeenCalledWith(
        expect.stringContaining('lapsed_donor'),
        expect.any(Function),
        120
      );
    });
  });

  describe('getInsight', () => {
    it('returns insight for correct org', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockInsight);

      const result = await service.getInsight(ORG_ID, INSIGHT_ID);

      expect(result).toEqual(mockInsight);
    });

    it('throws NotFoundError when null', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);

      await expect(service.getInsight(ORG_ID, INSIGHT_ID)).rejects.toThrow(NotFoundError);
    });

    it('throws NotFoundError for wrong org', async () => {
      mockRepo.findById.mockResolvedValueOnce({ ...mockInsight, organizationId: 'other-org' });

      await expect(service.getInsight(ORG_ID, INSIGHT_ID)).rejects.toMatchObject({
        code: 'INSIGHT_NOT_FOUND',
      });
    });

    it('handles snake_case organization_id', async () => {
      mockRepo.findById.mockResolvedValueOnce({
        id: INSIGHT_ID,
        organization_id: ORG_ID,
        title: 'Test',
      });

      const result = await service.getInsight(ORG_ID, INSIGHT_ID);
      expect(result.id).toBe(INSIGHT_ID);
    });
  });

  describe('markRead', () => {
    it('marks insight as read and publishes event', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockInsight);
      const readInsight = { ...mockInsight, isRead: true };
      mockRepo.markRead.mockResolvedValueOnce(readInsight);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.deletePattern.mockResolvedValue(undefined);
      mockCache.del.mockResolvedValue(undefined);

      const result = await service.markRead(ORG_ID, INSIGHT_ID);

      expect(result.isRead).toBe(true);
      expect(mockRepo.markRead).toHaveBeenCalledWith(INSIGHT_ID);
      expect(mockBus.publish).toHaveBeenCalledWith(
        'insight.read',
        expect.objectContaining({ insightId: INSIGHT_ID })
      );
    });

    it('throws NotFoundError when markRead returns null', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockInsight);
      mockRepo.markRead.mockResolvedValueOnce(null);

      await expect(service.markRead(ORG_ID, INSIGHT_ID)).rejects.toThrow(NotFoundError);
    });
  });

  describe('dismissInsight', () => {
    it('dismisses insight and publishes event', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockInsight);
      const dismissed = { ...mockInsight, isDismissed: true };
      mockRepo.markDismissed.mockResolvedValueOnce(dismissed);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.deletePattern.mockResolvedValue(undefined);
      mockCache.del.mockResolvedValue(undefined);

      const result = await service.dismissInsight(ORG_ID, INSIGHT_ID);

      expect(result.isDismissed).toBe(true);
      expect(mockBus.publish).toHaveBeenCalledWith(
        'insight.dismissed',
        expect.objectContaining({ insightId: INSIGHT_ID })
      );
    });

    it('throws NotFoundError when markDismissed returns null', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockInsight);
      mockRepo.markDismissed.mockResolvedValueOnce(null);

      await expect(service.dismissInsight(ORG_ID, INSIGHT_ID)).rejects.toThrow(NotFoundError);
    });
  });

  describe('getUnreadCount', () => {
    it('caches unread count with 60s TTL', async () => {
      mockCache.getOrSet.mockResolvedValueOnce(7);

      const result = await service.getUnreadCount(ORG_ID);

      expect(result).toBe(7);
      expect(mockCache.getOrSet).toHaveBeenCalledWith(
        `insights:unread:${ORG_ID}`,
        expect.any(Function),
        60
      );
    });
  });

  describe('generateInsights', () => {
    it('delegates to generator and publishes event', async () => {
      mockGenerator.generateForOrg.mockResolvedValueOnce(4);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.deletePattern.mockResolvedValue(undefined);
      mockCache.del.mockResolvedValue(undefined);

      const result = await service.generateInsights(ORG_ID);

      expect(result).toEqual({ generated: 4 });
      expect(mockGenerator.generateForOrg).toHaveBeenCalledWith(ORG_ID);
      expect(mockBus.publish).toHaveBeenCalledWith(
        'insight.generated',
        expect.objectContaining({ organizationId: ORG_ID, count: 4 })
      );
    });

    it('returns zero when no insights generated', async () => {
      mockGenerator.generateForOrg.mockResolvedValueOnce(0);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.deletePattern.mockResolvedValue(undefined);
      mockCache.del.mockResolvedValue(undefined);

      const result = await service.generateInsights(ORG_ID);

      expect(result).toEqual({ generated: 0 });
    });
  });
});
