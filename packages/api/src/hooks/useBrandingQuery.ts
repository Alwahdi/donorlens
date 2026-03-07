import { useQuery } from '@tanstack/react-query';
import { brandingApi } from '../api/branding';
import type { OrgBranding, BrandingOverrides } from '../types/branding';

export function useBrandingQuery() {
  return useQuery<OrgBranding>({
    queryKey: ['branding'],
    queryFn: () => brandingApi.getBranding(),
    staleTime: 5 * 60 * 1000,
  });
}

export function useCampaignBrandingOverridesQuery(campaignId: string) {
  return useQuery<BrandingOverrides | null>({
    queryKey: ['branding', 'campaigns', campaignId],
    queryFn: () => brandingApi.getCampaignBrandingOverrides(campaignId),
    enabled: !!campaignId,
    staleTime: 5 * 60 * 1000,
  });
}

export function useEventBrandingOverridesQuery(eventId: string) {
  return useQuery<BrandingOverrides | null>({
    queryKey: ['branding', 'events', eventId],
    queryFn: () => brandingApi.getEventBrandingOverrides(eventId),
    enabled: !!eventId,
    staleTime: 5 * 60 * 1000,
  });
}
