import { useQuery } from '@tanstack/react-query';
import { aiUsageApi } from '../api/ai-usage';

export const aiUsageKeys = {
  all: ['ai-usage'] as const,
  overview: () => [...aiUsageKeys.all, 'overview'] as const,
  daily: (days?: number) => [...aiUsageKeys.all, 'daily', days] as const,
};

export function useAIUsageOverviewQuery() {
  return useQuery({
    queryKey: aiUsageKeys.overview(),
    queryFn: () => aiUsageApi.getUsageOverview(),
    staleTime: 60_000,
  });
}

export function useAIUsageDailyQuery(days?: number) {
  return useQuery({
    queryKey: aiUsageKeys.daily(days),
    queryFn: () => aiUsageApi.getUsageDaily(days),
    staleTime: 60_000,
  });
}
