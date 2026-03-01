import { useQuery } from '@tanstack/react-query';
import { insightApi } from '../api/insights';
import type { Insight, InsightListFilters } from '../types/insights';

export const insightKeys = {
  all: ['insights'] as const,
  lists: () => [...insightKeys.all, 'list'] as const,
  list: (filters: InsightListFilters) => [...insightKeys.lists(), filters] as const,
  unreadCount: () => [...insightKeys.all, 'unread-count'] as const,
};

export function useInsightListQuery(filters: InsightListFilters = {}) {
  return useQuery<Insight[]>({
    queryKey: insightKeys.list(filters),
    queryFn: () => insightApi.list(filters),
    staleTime: 60 * 1000,
  });
}

export function useInsightUnreadCountQuery() {
  return useQuery<number>({
    queryKey: insightKeys.unreadCount(),
    queryFn: () => insightApi.unreadCount(),
    staleTime: 30_000,
  });
}
