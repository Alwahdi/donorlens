import { useQuery } from '@tanstack/react-query';
import { publicCampaignApi } from '../api/public-campaigns';

export function usePublicCampaignQuery(slug: string, orgSlug?: string) {
  return useQuery({
    queryKey: ['public-campaign', orgSlug, slug],
    queryFn: () => publicCampaignApi.getBySlug(orgSlug!, slug),
    enabled: !!slug && !!orgSlug,
    staleTime: 1000 * 60, // 1 minute
    retry: false,
  });
}
