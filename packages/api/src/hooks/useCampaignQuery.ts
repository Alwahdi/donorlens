import { useQuery } from '@tanstack/react-query';
import { campaignApi } from '../api/campaign';
import type { Campaign, CampaignListFilters } from '../types/campaigns';

export function useCampaignListQuery(filters: CampaignListFilters = {}) {
  return useQuery<Campaign[]>({
    queryKey: ['campaigns', 'list', filters],
    queryFn: () => campaignApi.list(filters),
    staleTime: 60 * 1000, // 1 minute
  });
}

export function useCampaignQuery(id: string) {
  return useQuery<Campaign>({
    queryKey: ['campaigns', 'detail', id],
    queryFn: () => campaignApi.getById(id),
    enabled: !!id,
    staleTime: 60 * 1000,
  });
}
