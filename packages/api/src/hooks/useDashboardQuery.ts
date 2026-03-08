import { useQuery } from '@tanstack/react-query';
import { dashboardApi } from '../api/dashboard';

export function useDashboardStatsQuery(params?: { from?: string; to?: string }) {
  return useQuery({
    queryKey: ['dashboard-stats', params?.from, params?.to],
    queryFn: () => dashboardApi.getStats(params),
    staleTime: 15_000,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  });
}
