import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SegmentService } from '../service.js';
import { NotFoundError } from '../../../infrastructure/errors/index.js';

vi.mock('../repositories/segment.repository.js', () => ({
  segmentRepository: {
    findPaginated: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    softDelete: vi.fn(),
    previewRules: vi.fn(),
    getMatchingContactIds: vi.fn(),
    setMembers: vi.fn(),
    getContactCount: vi.fn(),
    getMembers: vi.fn(),
  },
  SegmentRepository: class {},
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

import { segmentRepository } from '../repositories/segment.repository.js';
import { cache } from '../../../infrastructure/cache/redis.js';
import { eventBus } from '../../../infrastructure/events/bus.js';

const mockRepo = segmentRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockCache = cache as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockBus = eventBus as unknown as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'org-test-123';
const USER_ID = 'user-test-456';
const SEGMENT_ID = 'segment-test-789';

const mockRules = { combinator: 'and' as const, rules: [{ field: 'donorStatus', operator: '=', value: 'active' }] };

const mockSegment = {
  id: SEGMENT_ID,
  organizationId: ORG_ID,
  name: 'Active Donors',
  isDynamic: true,
  rules: mockRules,
  contactCount: 42,
};

describe('SegmentService', () => {
  let service: SegmentService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new SegmentService(segmentRepository as any);
  });

  describe('listSegments', () => {
    it('caches results with 2-minute TTL', async () => {
      const page = { data: [mockSegment], pagination: { total: 1, page: 1, limit: 20 } };
      mockCache.getOrSet.mockResolvedValueOnce(page);

      await service.listSegments(ORG_ID, { page: 1, limit: 20 } as any);

      expect(mockCache.getOrSet).toHaveBeenCalledWith(
        expect.stringContaining(`segments:list:${ORG_ID}`),
        expect.any(Function),
        120
      );
    });
  });

  describe('getSegment', () => {
    it('returns segment when found', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockSegment);

      const result = await service.getSegment(ORG_ID, SEGMENT_ID);

      expect(result).toEqual(mockSegment);
      expect(mockRepo.findById).toHaveBeenCalledWith(ORG_ID, SEGMENT_ID);
    });

    it('throws NotFoundError when segment is null', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);

      await expect(service.getSegment(ORG_ID, SEGMENT_ID)).rejects.toThrow(NotFoundError);
    });

    it('throws NotFoundError with correct code', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);

      await expect(service.getSegment(ORG_ID, SEGMENT_ID)).rejects.toMatchObject({
        code: 'SEGMENT_NOT_FOUND',
      });
    });
  });

  describe('createSegment', () => {
    it('creates segment and publishes event', async () => {
      mockRepo.create.mockResolvedValueOnce(mockSegment);
      mockRepo.getMatchingContactIds.mockResolvedValueOnce(['c1', 'c2']);
      mockRepo.setMembers.mockResolvedValueOnce(undefined);
      mockRepo.update.mockResolvedValueOnce(mockSegment);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.clear.mockResolvedValue(undefined);

      const result = await service.createSegment(
        ORG_ID,
        { name: 'Active Donors', isDynamic: true, rules: mockRules } as any,
        USER_ID
      );

      expect(result).toEqual(mockSegment);
      expect(mockBus.publish).toHaveBeenCalledWith(
        'segment.created',
        expect.objectContaining({ segmentId: SEGMENT_ID })
      );
    });

    it('computes members for dynamic segments with rules', async () => {
      mockRepo.create.mockResolvedValueOnce(mockSegment);
      mockRepo.getMatchingContactIds.mockResolvedValueOnce(['c1']);
      mockRepo.setMembers.mockResolvedValueOnce(undefined);
      mockRepo.update.mockResolvedValueOnce(mockSegment);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.clear.mockResolvedValue(undefined);

      await service.createSegment(
        ORG_ID,
        { name: 'Test', isDynamic: true, rules: mockRules } as any,
        USER_ID
      );

      expect(mockRepo.getMatchingContactIds).toHaveBeenCalledWith(ORG_ID, mockRules);
      expect(mockRepo.setMembers).toHaveBeenCalledWith(SEGMENT_ID, ['c1']);
    });

    it('skips member computation for empty rules', async () => {
      const emptyRules = { combinator: 'and' as const, rules: [] };
      mockRepo.create.mockResolvedValueOnce({ ...mockSegment, rules: emptyRules });
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.clear.mockResolvedValue(undefined);

      await service.createSegment(
        ORG_ID,
        { name: 'Empty', isDynamic: true, rules: emptyRules } as any,
        USER_ID
      );

      expect(mockRepo.getMatchingContactIds).not.toHaveBeenCalled();
    });

    it('skips member computation for static segments', async () => {
      mockRepo.create.mockResolvedValueOnce(mockSegment);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.clear.mockResolvedValue(undefined);

      await service.createSegment(
        ORG_ID,
        { name: 'Static', isDynamic: false, rules: mockRules } as any,
        USER_ID
      );

      expect(mockRepo.getMatchingContactIds).not.toHaveBeenCalled();
    });

    it('defaults source to manual', async () => {
      mockRepo.create.mockResolvedValueOnce(mockSegment);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.clear.mockResolvedValue(undefined);

      await service.createSegment(
        ORG_ID,
        { name: 'Test', isDynamic: false, rules: { combinator: 'and', rules: [] } } as any,
        USER_ID
      );

      expect(mockRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ source: 'manual' })
      );
    });
  });

  describe('updateSegment', () => {
    it('updates and publishes segment.updated', async () => {
      const updated = { ...mockSegment, name: 'New Name' };
      mockRepo.findById.mockResolvedValueOnce(mockSegment);
      mockRepo.update.mockResolvedValueOnce(updated);
      mockRepo.getMatchingContactIds.mockResolvedValueOnce(['c1', 'c2']);
      mockRepo.setMembers.mockResolvedValueOnce(undefined);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.clear.mockResolvedValue(undefined);

      const result = await service.updateSegment(ORG_ID, SEGMENT_ID, { name: 'New Name' } as any, USER_ID);

      expect(result.name).toBe('New Name');
      expect(mockBus.publish).toHaveBeenCalledWith(
        'segment.updated',
        expect.objectContaining({
          before: mockSegment,
          after: updated,
        })
      );
    });

    it('throws NotFoundError when update returns null', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockSegment);
      mockRepo.update.mockResolvedValueOnce(null);

      await expect(
        service.updateSegment(ORG_ID, SEGMENT_ID, { name: 'X' } as any, USER_ID)
      ).rejects.toThrow(NotFoundError);
    });

    it('recomputes members when rules change on dynamic segment', async () => {
      const newRules = { combinator: 'and' as const, rules: [{ field: 'totalGiven', operator: '>', value: 1000 }] };
      mockRepo.findById.mockResolvedValueOnce(mockSegment);
      mockRepo.update.mockResolvedValueOnce({ ...mockSegment, rules: newRules });
      mockRepo.getMatchingContactIds.mockResolvedValueOnce(['c3']);
      mockRepo.setMembers.mockResolvedValueOnce(undefined);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.clear.mockResolvedValue(undefined);

      await service.updateSegment(ORG_ID, SEGMENT_ID, { rules: newRules } as any, USER_ID);

      expect(mockRepo.getMatchingContactIds).toHaveBeenCalled();
    });
  });

  describe('deleteSegment', () => {
    it('soft-deletes and publishes segment.deleted', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockSegment);
      mockRepo.softDelete.mockResolvedValueOnce(true);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.clear.mockResolvedValue(undefined);

      await service.deleteSegment(ORG_ID, SEGMENT_ID, USER_ID);

      expect(mockRepo.softDelete).toHaveBeenCalledWith(SEGMENT_ID, ORG_ID);
      expect(mockBus.publish).toHaveBeenCalledWith(
        'segment.deleted',
        expect.objectContaining({ segmentId: SEGMENT_ID })
      );
    });

    it('throws NotFoundError when softDelete returns false', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockSegment);
      mockRepo.softDelete.mockResolvedValueOnce(false);

      await expect(service.deleteSegment(ORG_ID, SEGMENT_ID, USER_ID)).rejects.toThrow(
        NotFoundError
      );
    });
  });

  describe('previewSegment', () => {
    it('delegates to repository', async () => {
      const preview = { count: 5, samples: [{ id: 'c1' }] };
      mockRepo.previewRules.mockResolvedValueOnce(preview);

      const result = await service.previewSegment(ORG_ID, mockRules);

      expect(result).toEqual(preview);
      expect(mockRepo.previewRules).toHaveBeenCalledWith(ORG_ID, mockRules);
    });
  });

  describe('refreshSegment', () => {
    it('recomputes members and updates count', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockSegment);
      mockRepo.getMatchingContactIds.mockResolvedValueOnce(['c1', 'c2', 'c3']);
      mockRepo.setMembers.mockResolvedValueOnce(undefined);
      mockRepo.update.mockResolvedValue({ ...mockSegment, contactCount: 3 });
      mockRepo.getContactCount.mockResolvedValueOnce(3);
      mockCache.clear.mockResolvedValue(undefined);

      const result = await service.refreshSegment(ORG_ID, SEGMENT_ID);

      expect(result.contactCount).toBe(3);
      expect(mockRepo.getContactCount).toHaveBeenCalledWith(SEGMENT_ID);
    });
  });

  describe('getSegmentContacts', () => {
    it('verifies segment exists then returns members', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockSegment);
      const page = { data: [{ id: 'c1' }], pagination: { total: 1, page: 1, limit: 20 } };
      mockRepo.getMembers.mockResolvedValueOnce(page);

      const result = await service.getSegmentContacts(SEGMENT_ID, ORG_ID, 1, 20);

      expect(result.data).toHaveLength(1);
      expect(mockRepo.getMembers).toHaveBeenCalledWith(SEGMENT_ID, 1, 20);
    });

    it('throws NotFoundError if segment does not exist', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);

      await expect(service.getSegmentContacts(SEGMENT_ID, ORG_ID)).rejects.toThrow(NotFoundError);
    });
  });
});
