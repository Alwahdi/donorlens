import { useQuery } from '@tanstack/react-query';
import { activityApi, type ActivityEntry, type ActivityFilters } from '../api/activity.js';

const activityKeys = {
  all: ['activity'] as const,
  list: (filters: ActivityFilters) => [...activityKeys.all, 'list', filters] as const,
};

export function useActivityQuery(filters: ActivityFilters = {}, enabled = true) {
  return useQuery<ActivityEntry[]>({
    queryKey: activityKeys.list(filters),
    queryFn: () => activityApi.list(filters),
    staleTime: 30_000,
    enabled,
  });
}
