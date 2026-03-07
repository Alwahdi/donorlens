import { cache } from '../../infrastructure/cache/redis.js';
import { brandingRepository } from './repository.js';
import { orgBrandingSchema, brandingOverridesSchema } from './validation.js';
import type { OrgBranding, BrandingOverrides } from './types.js';

const SYSTEM_DEFAULTS: OrgBranding = {
  primaryColor: '#10b981',
  secondaryColor: '#8b5cf6',
  backgroundColor: '#0c1929',
  textColor: '#ffffff',
  fontFamily: 'Inter',
  headerStyle: 'banner',
  buttonStyle: 'rounded',
  showPoweredBy: true,
};

class BrandingService {
  async getBranding(orgId: string): Promise<OrgBranding> {
    const cacheKey = `branding:org:${orgId}`;
    try {
      return await cache.getOrSet(cacheKey, () => brandingRepository.getBranding(orgId), 300);
    } catch {
      return {};
    }
  }

  async updateBranding(orgId: string, branding: OrgBranding): Promise<OrgBranding> {
    const validated = orgBrandingSchema.parse(branding);
    const result = await brandingRepository.updateBranding(orgId, validated as OrgBranding);
    await cache.del(`branding:org:${orgId}`);
    await cache.del(`branding:resolved:${orgId}`);
    return result;
  }

  async getResolvedBranding(
    orgId: string,
    entityType?: 'campaign' | 'event',
    entityId?: string
  ): Promise<OrgBranding> {
    const orgBranding = await this.getBranding(orgId);
    const base = { ...SYSTEM_DEFAULTS, ...orgBranding };

    if (!entityType || !entityId) return base;

    let overrides: BrandingOverrides | null = null;
    try {
      if (entityType === 'campaign') {
        overrides = await brandingRepository.getCampaignBrandingOverrides(entityId);
      } else if (entityType === 'event') {
        overrides = await brandingRepository.getEventBrandingOverrides(entityId);
      }
    } catch {
      // branding_overrides column may not exist yet
    }

    if (!overrides) return base;

    return { ...base, ...overrides };
  }

  async getCampaignOverrides(campaignId: string): Promise<BrandingOverrides | null> {
    return brandingRepository.getCampaignBrandingOverrides(campaignId);
  }

  async updateCampaignOverrides(
    campaignId: string,
    overrides: BrandingOverrides | null
  ): Promise<void> {
    if (overrides) brandingOverridesSchema.parse(overrides);
    await brandingRepository.updateCampaignBrandingOverrides(campaignId, overrides);
  }

  async getEventOverrides(eventId: string): Promise<BrandingOverrides | null> {
    return brandingRepository.getEventBrandingOverrides(eventId);
  }

  async updateEventOverrides(
    eventId: string,
    overrides: BrandingOverrides | null
  ): Promise<void> {
    if (overrides) brandingOverridesSchema.parse(overrides);
    await brandingRepository.updateEventBrandingOverrides(eventId, overrides);
  }
}

export const brandingService = new BrandingService();
