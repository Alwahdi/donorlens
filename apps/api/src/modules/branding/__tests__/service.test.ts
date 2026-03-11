import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../../infrastructure/cache/redis.js', () => ({
  cache: { getOrSet: vi.fn(), del: vi.fn() },
}));

vi.mock('../repository.js', () => ({
  brandingRepository: {
    getBranding: vi.fn(),
    updateBranding: vi.fn(),
    getCampaignBrandingOverrides: vi.fn(),
    updateCampaignBrandingOverrides: vi.fn(),
    getEventBrandingOverrides: vi.fn(),
    updateEventBrandingOverrides: vi.fn(),
  },
}));

vi.mock('../validation.js', () => ({
  orgBrandingSchema: { parse: vi.fn((v: any) => v) },
  brandingOverridesSchema: { parse: vi.fn((v: any) => v) },
}));

import { brandingService } from '../service.js';
import { cache } from '../../../infrastructure/cache/redis.js';
import { brandingRepository } from '../repository.js';

const mockCache = cache as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockRepo = brandingRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'org-1';

describe('BrandingService', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('getBranding', () => {
    it('returns cached branding', async () => {
      mockCache.getOrSet.mockResolvedValue({ primaryColor: '#ff0000' });
      const result = await brandingService.getBranding(ORG_ID);
      expect(result).toEqual({ primaryColor: '#ff0000' });
      expect(mockCache.getOrSet).toHaveBeenCalledWith(
        `branding:org:${ORG_ID}`,
        expect.any(Function),
        300
      );
    });

    it('returns empty object on cache error', async () => {
      mockCache.getOrSet.mockRejectedValue(new Error('Redis down'));
      const result = await brandingService.getBranding(ORG_ID);
      expect(result).toEqual({});
    });
  });

  describe('updateBranding', () => {
    it('validates, saves, and invalidates cache', async () => {
      const branding = { primaryColor: '#00ff00' };
      mockRepo.updateBranding.mockResolvedValue(branding);
      mockCache.del.mockResolvedValue(undefined);

      const result = await brandingService.updateBranding(ORG_ID, branding as any);

      expect(mockRepo.updateBranding).toHaveBeenCalledWith(ORG_ID, branding);
      expect(mockCache.del).toHaveBeenCalledWith(`branding:org:${ORG_ID}`);
      expect(mockCache.del).toHaveBeenCalledWith(`branding:resolved:${ORG_ID}`);
      expect(result).toEqual(branding);
    });
  });

  describe('getResolvedBranding', () => {
    it('returns base + system defaults without entity', async () => {
      mockCache.getOrSet.mockResolvedValue({ primaryColor: '#ff0000' });
      const result = await brandingService.getResolvedBranding(ORG_ID);
      expect(result.primaryColor).toBe('#ff0000');
      expect(result.fontFamily).toBe('Inter');
    });

    it('merges campaign overrides', async () => {
      mockCache.getOrSet.mockResolvedValue({ primaryColor: '#ff0000' });
      mockRepo.getCampaignBrandingOverrides.mockResolvedValue({ primaryColor: '#0000ff' });

      const result = await brandingService.getResolvedBranding(ORG_ID, 'campaign', 'camp-1');

      expect(result.primaryColor).toBe('#0000ff');
    });

    it('merges event overrides', async () => {
      mockCache.getOrSet.mockResolvedValue({});
      mockRepo.getEventBrandingOverrides.mockResolvedValue({ buttonStyle: 'pill' });

      const result = await brandingService.getResolvedBranding(ORG_ID, 'event', 'evt-1');

      expect(result.buttonStyle).toBe('pill');
    });

    it('returns base when overrides null', async () => {
      mockCache.getOrSet.mockResolvedValue({});
      mockRepo.getCampaignBrandingOverrides.mockResolvedValue(null);

      const result = await brandingService.getResolvedBranding(ORG_ID, 'campaign', 'camp-1');

      expect(result.fontFamily).toBe('Inter');
    });

    it('catches override errors gracefully', async () => {
      mockCache.getOrSet.mockResolvedValue({});
      mockRepo.getCampaignBrandingOverrides.mockRejectedValue(new Error('column not found'));

      const result = await brandingService.getResolvedBranding(ORG_ID, 'campaign', 'camp-1');

      expect(result.fontFamily).toBe('Inter');
    });
  });

  describe('campaign overrides', () => {
    it('getCampaignOverrides delegates', async () => {
      mockRepo.getCampaignBrandingOverrides.mockResolvedValue({ primaryColor: '#000' });
      const result = await brandingService.getCampaignOverrides('camp-1');
      expect(result).toEqual({ primaryColor: '#000' });
    });

    it('updateCampaignOverrides validates and saves', async () => {
      mockRepo.updateCampaignBrandingOverrides.mockResolvedValue(undefined);
      await brandingService.updateCampaignOverrides('camp-1', { primaryColor: '#000' } as any);
      expect(mockRepo.updateCampaignBrandingOverrides).toHaveBeenCalledWith('camp-1', {
        primaryColor: '#000',
      });
    });

    it('updateCampaignOverrides skips validation for null', async () => {
      mockRepo.updateCampaignBrandingOverrides.mockResolvedValue(undefined);
      await brandingService.updateCampaignOverrides('camp-1', null);
      expect(mockRepo.updateCampaignBrandingOverrides).toHaveBeenCalledWith('camp-1', null);
    });
  });

  describe('event overrides', () => {
    it('getEventOverrides delegates', async () => {
      mockRepo.getEventBrandingOverrides.mockResolvedValue(null);
      expect(await brandingService.getEventOverrides('evt-1')).toBeNull();
    });

    it('updateEventOverrides validates and saves', async () => {
      mockRepo.updateEventBrandingOverrides.mockResolvedValue(undefined);
      await brandingService.updateEventOverrides('evt-1', { buttonStyle: 'rounded' } as any);
      expect(mockRepo.updateEventBrandingOverrides).toHaveBeenCalledWith('evt-1', {
        buttonStyle: 'rounded',
      });
    });
  });
});
