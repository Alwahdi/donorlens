import { useQuery } from '@tanstack/react-query';
import { matchingGiftApi } from '../api/matching-gifts.js';
import type { MatchingGiftRequest, MatchingGiftCompany, MatchingGiftStats, MatchRequestFilters } from '../types/matching-gifts.js';

export const matchingGiftKeys = {
  all: ['matching-gifts'] as const,
  lists: () => [...matchingGiftKeys.all, 'list'] as const,
  list: (filters: MatchRequestFilters) => [...matchingGiftKeys.lists(), filters] as const,
  details: () => [...matchingGiftKeys.all, 'detail'] as const,
  detail: (id: string) => [...matchingGiftKeys.details(), id] as const,
  stats: () => [...matchingGiftKeys.all, 'stats'] as const,
  companies: () => [...matchingGiftKeys.all, 'companies'] as const,
};

export function useMatchingGiftListQuery(filters: MatchRequestFilters = {}) {
  return useQuery<MatchingGiftRequest[]>({
    queryKey: matchingGiftKeys.list(filters),
    queryFn: () => matchingGiftApi.list(filters),
    staleTime: 60_000,
  });
}

export function useMatchingGiftQuery(id: string) {
  return useQuery<MatchingGiftRequest>({
    queryKey: matchingGiftKeys.detail(id),
    queryFn: () => matchingGiftApi.getById(id),
    enabled: !!id,
    staleTime: 60_000,
  });
}

export function useMatchingGiftStatsQuery() {
  return useQuery<MatchingGiftStats>({
    queryKey: matchingGiftKeys.stats(),
    queryFn: () => matchingGiftApi.getStats(),
    staleTime: 120_000,
  });
}

export function useMatchingGiftCompaniesQuery() {
  return useQuery<MatchingGiftCompany[]>({
    queryKey: matchingGiftKeys.companies(),
    queryFn: () => matchingGiftApi.listCompanies(),
    staleTime: 300_000,
  });
}
