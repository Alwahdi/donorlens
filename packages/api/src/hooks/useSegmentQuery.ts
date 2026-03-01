import { useQuery } from '@tanstack/react-query';
import { segmentApi } from '../api/segments';
import type { Segment, SegmentListFilters } from '../types/segments';

export const segmentKeys = {
  all: ['segments'] as const,
  lists: () => [...segmentKeys.all, 'list'] as const,
  list: (filters: SegmentListFilters) => [...segmentKeys.lists(), filters] as const,
  details: () => [...segmentKeys.all, 'detail'] as const,
  detail: (id: string) => [...segmentKeys.details(), id] as const,
  contacts: (id: string, filters?: any) => [...segmentKeys.all, 'contacts', id, filters] as const,
};

export function useSegmentListQuery(filters: SegmentListFilters = {}) {
  return useQuery<Segment[]>({
    queryKey: segmentKeys.list(filters),
    queryFn: () => segmentApi.list(filters),
    staleTime: 60 * 1000,
  });
}

export function useSegmentQuery(id: string) {
  return useQuery<Segment>({
    queryKey: segmentKeys.detail(id),
    queryFn: () => segmentApi.getById(id),
    enabled: !!id,
    staleTime: 60 * 1000,
  });
}

export function useSegmentContactsQuery(
  id: string,
  filters: { page?: number; limit?: number } = {}
) {
  return useQuery<any[]>({
    queryKey: segmentKeys.contacts(id, filters),
    queryFn: () => segmentApi.getContacts(id, filters),
    enabled: !!id,
    staleTime: 30 * 1000,
  });
}
