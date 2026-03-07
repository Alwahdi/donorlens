import { apiClient } from '../client';
import type { OrgBranding, BrandingOverrides } from '../types/branding';

const BASE = '/api/branding';

export const brandingApi = {
  async getBranding(): Promise<OrgBranding> {
    return apiClient.get<OrgBranding>(BASE);
  },

  async updateBranding(data: OrgBranding): Promise<OrgBranding> {
    return apiClient.put<OrgBranding>(BASE, data);
  },

  async getCampaignBrandingOverrides(campaignId: string): Promise<BrandingOverrides | null> {
    return apiClient.get<BrandingOverrides | null>(`${BASE}/campaigns/${campaignId}`);
  },

  async updateCampaignBrandingOverrides(campaignId: string, data: BrandingOverrides | null): Promise<void> {
    return apiClient.put<void>(`${BASE}/campaigns/${campaignId}`, data);
  },

  async getEventBrandingOverrides(eventId: string): Promise<BrandingOverrides | null> {
    return apiClient.get<BrandingOverrides | null>(`${BASE}/events/${eventId}`);
  },

  async updateEventBrandingOverrides(eventId: string, data: BrandingOverrides | null): Promise<void> {
    return apiClient.put<void>(`${BASE}/events/${eventId}`, data);
  },
};
