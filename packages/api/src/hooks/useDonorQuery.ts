import { useQuery } from '@tanstack/react-query';
import { donorApi } from '../api/donor';
import type { Donor, DonorListFilters } from '../types/donors';

export const donorKeys = {
  all: ['donors'] as const,
  lists: () => [...donorKeys.all, 'list'] as const,
  list: (filters: DonorListFilters) => [...donorKeys.lists(), filters] as const,
  details: () => [...donorKeys.all, 'detail'] as const,
  detail: (id: string) => [...donorKeys.details(), id] as const,
};

export function useDonorListQuery(filters: DonorListFilters = {}) {
  return useQuery<Donor[]>({
    queryKey: donorKeys.list(filters),
    queryFn: () => donorApi.list(filters),
    staleTime: 60 * 1000, // 1 minute
  });
}

export function useDonorQuery(id: string) {
  return useQuery<Donor>({
    queryKey: donorKeys.detail(id),
    queryFn: () => donorApi.getById(id),
    enabled: !!id,
    staleTime: 60 * 1000,
  });
}
