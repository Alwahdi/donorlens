import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CampaignService } from '../service.js';
import { NotFoundError } from '../../../infrastructure/errors/index.js';

vi.mock('../repositories/campaign.repository.js', () => ({
  campaignRepository: {
    findPaginated: vi.fn(),
    findById: vi.fn(),
    findBySlug: vi.fn(),
    findPublicBySlug: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    softDelete: vi.fn(),
  },
  CampaignRepository: class {},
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

import { campaignRepository } from '../repositories/campaign.repository.js';
import { cache } from '../../../infrastructure/cache/redis.js';
import { eventBus } from '../../../infrastructure/events/bus.js';

const mockRepo = campaignRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockCache = cache as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockBus = eventBus as unknown as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'org-test-123';
const USER_ID = 'user-test-456';
const CAMPAIGN_ID = 'campaign-test-789';

const mockCampaign = {
  id: CAMPAIGN_ID,
  organizationId: ORG_ID,
  name: 'Spring Appeal',
  slug: 'spring-appeal',
  status: 'active',
  goalAmount: 100000,
  raisedAmount: 45000,
};

describe('CampaignService', () => {
  let service: CampaignService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new CampaignService(campaignRepository as any);
  });

  describe('listCampaigns', () => {
    it('uses cache with 5-minute TTL', async () => {
      const page = { data: [mockCampaign], pagination: { total: 1, page: 1, limit: 20 } };
      mockCache.getOrSet.mockResolvedValueOnce(page);

      await service.listCampaigns(ORG_ID, { page: 1, limit: 20 } as any);

      expect(mockCache.getOrSet).toHaveBeenCalledWith(
        expect.stringContaining(`campaigns:list:${ORG_ID}`),
        expect.any(Function),
        30
      );
    });

    it('queries repository on cache miss', async () => {
      const page = { data: [mockCampaign], pagination: { total: 1, page: 1, limit: 20 } };
      mockCache.getOrSet.mockImplementationOnce(async (_k: string, f: () => Promise<any>) => f());
      mockRepo.findPaginated.mockResolvedValueOnce(page);

      await service.listCampaigns(ORG_ID, { page: 1, limit: 20 } as any);

      expect(mockRepo.findPaginated).toHaveBeenCalledWith(ORG_ID, { page: 1, limit: 20 });
    });
  });

  describe('getCampaign', () => {
    it('returns campaign for correct org', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockCampaign);

      const result = await service.getCampaign(ORG_ID, CAMPAIGN_ID);

      expect(result).toEqual(mockCampaign);
    });

    it('throws NotFoundError when campaign not found', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);

      await expect(service.getCampaign(ORG_ID, CAMPAIGN_ID)).rejects.toThrow(NotFoundError);
    });

    it('throws NotFoundError when campaign belongs to different org', async () => {
      mockRepo.findById.mockResolvedValueOnce({ ...mockCampaign, organizationId: 'other-org' });

      await expect(service.getCampaign(ORG_ID, CAMPAIGN_ID)).rejects.toMatchObject({
        code: 'CAMPAIGN_NOT_FOUND',
      });
    });
  });

  describe('createCampaign', () => {
    const createDto = {
      name: 'Fall Drive',
      slug: 'fall-drive',
      status: 'draft',
      goalAmount: 50000,
    };

    it('creates campaign and publishes event', async () => {
      mockRepo.create.mockResolvedValueOnce(mockCampaign);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.clear.mockResolvedValueOnce(undefined);

      const result = await service.createCampaign(ORG_ID, createDto as any, USER_ID);

      expect(mockRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ organization_id: ORG_ID }),
        USER_ID
      );
      expect(mockBus.publish).toHaveBeenCalledWith(
        'campaign.created',
        expect.objectContaining({
          campaignId: CAMPAIGN_ID,
          organizationId: ORG_ID,
        })
      );
      expect(result).toEqual(mockCampaign);
    });
  });

  describe('updateCampaign', () => {
    it('updates and publishes event with before/after', async () => {
      const updated = { ...mockCampaign, name: 'Updated Appeal' };
      mockRepo.findById.mockResolvedValueOnce(mockCampaign);
      mockRepo.update.mockResolvedValueOnce(updated);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.clear.mockResolvedValueOnce(undefined);

      const result = await service.updateCampaign(
        ORG_ID,
        CAMPAIGN_ID,
        { name: 'Updated Appeal' } as any,
        USER_ID
      );

      expect(result).toEqual(updated);
      expect(mockBus.publish).toHaveBeenCalledWith(
        'campaign.updated',
        expect.objectContaining({
          before: mockCampaign,
          after: updated,
        })
      );
    });

    it('throws NotFoundError when update returns null', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockCampaign);
      mockRepo.update.mockResolvedValueOnce(null);

      await expect(service.updateCampaign(ORG_ID, CAMPAIGN_ID, {} as any, USER_ID)).rejects.toThrow(
        NotFoundError
      );
    });
  });

  describe('deleteCampaign', () => {
    it('soft-deletes and publishes event', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockCampaign);
      mockRepo.softDelete.mockResolvedValueOnce(true);
      mockBus.publish.mockResolvedValueOnce(undefined);
      mockCache.clear.mockResolvedValueOnce(undefined);

      await service.deleteCampaign(ORG_ID, CAMPAIGN_ID, USER_ID);

      expect(mockBus.publish).toHaveBeenCalledWith(
        'campaign.deleted',
        expect.objectContaining({
          campaignId: CAMPAIGN_ID,
        })
      );
    });
  });

  describe('getPublicCampaign', () => {
    it('returns active campaign by slug', async () => {
      mockCache.getOrSet.mockImplementationOnce(async (_k: string, f: () => Promise<any>) => f());
      mockRepo.findPublicBySlug.mockResolvedValueOnce(mockCampaign);

      const result = await service.getPublicCampaign('test-org', 'spring-appeal');

      expect(result).toEqual(mockCampaign);
    });

    it('throws NotFoundError for unknown slug', async () => {
      mockCache.getOrSet.mockImplementationOnce(async (_k: string, f: () => Promise<any>) => f());
      mockRepo.findPublicBySlug.mockResolvedValueOnce(null);

      await expect(service.getPublicCampaign('test-org', 'nonexistent')).rejects.toThrow(
        NotFoundError
      );
    });

    it('caches public campaign with 1-minute TTL', async () => {
      mockCache.getOrSet.mockResolvedValueOnce(mockCampaign);

      await service.getPublicCampaign('test-org', 'spring-appeal');

      expect(mockCache.getOrSet).toHaveBeenCalledWith(
        'campaigns:public:test-org:spring-appeal',
        expect.any(Function),
        60
      );
    });
  });
});
