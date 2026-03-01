import { useQuery } from '@tanstack/react-query';
import { publicCampaignApi } from '../api/public-campaigns';

export function usePublicCampaignQuery(slug: string) {
  return useQuery({
    queryKey: ['public-campaign', slug],
    queryFn: () => publicCampaignApi.getBySlug(slug),
    enabled: !!slug,
    staleTime: 1000 * 60, // 1 minute
    retry: false,
  });
}
