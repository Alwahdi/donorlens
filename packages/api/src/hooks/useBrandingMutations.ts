import { useMutation, useQueryClient } from '@tanstack/react-query';
import { brandingApi } from '../api/branding';
import type { OrgBranding, BrandingOverrides } from '../types/branding';

export function useBrandingMutations() {
  const queryClient = useQueryClient();

  const update = useMutation({
    mutationFn: (data: OrgBranding) => brandingApi.updateBranding(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['branding'] });
    },
  });

  return { update };
}

export function useCampaignBrandingMutations(campaignId: string) {
  const queryClient = useQueryClient();

  const update = useMutation({
    mutationFn: (data: BrandingOverrides | null) =>
      brandingApi.updateCampaignBrandingOverrides(campaignId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['branding', 'campaigns', campaignId] });
    },
  });

  return { update };
}

export function useEventBrandingMutations(eventId: string) {
  const queryClient = useQueryClient();

  const update = useMutation({
    mutationFn: (data: BrandingOverrides | null) =>
      brandingApi.updateEventBrandingOverrides(eventId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['branding', 'events', eventId] });
    },
  });

  return { update };
}
