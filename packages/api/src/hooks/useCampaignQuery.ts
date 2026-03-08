import { useQuery } from '@tanstack/react-query';
import { campaignApi } from '../api/campaign';
import type { Campaign, CampaignListFilters, CampaignActivityEntry } from '../types/campaigns';

export function useCampaignListQuery(filters: CampaignListFilters = {}) {
  return useQuery<Campaign[]>({
    queryKey: ['campaigns', 'list', filters],
    queryFn: () => campaignApi.list(filters),
    staleTime: 10 * 1000,
    refetchOnMount: 'always',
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

export function useCampaignTemplatesQuery(filters: { page?: number; limit?: number } = {}) {
  return useQuery<Campaign[]>({
    queryKey: ['campaigns', 'templates', filters],
    queryFn: () => campaignApi.listTemplates(filters),
    staleTime: 60 * 1000,
  });
}

export function useCampaignActivityQuery(id: string, params: { limit?: number; offset?: number } = {}) {
  return useQuery<CampaignActivityEntry[]>({
    queryKey: ['campaigns', 'activity', id, params],
    queryFn: () => campaignApi.getActivity(id, params),
    enabled: !!id,
    staleTime: 30 * 1000,
  });
}
