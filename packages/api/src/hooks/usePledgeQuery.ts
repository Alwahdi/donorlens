import { useQuery } from '@tanstack/react-query';
import { pledgeApi, pledgePortalApi } from '../api/pledges.js';
import type {
  Pledge,
  PledgeWithInstallments,
  PledgeFilters,
  PledgeStats,
  PledgeReport,
  PortalPledge,
} from '../types/pledges.js';

export const pledgeKeys = {
  all: ['pledges'] as const,
  lists: () => [...pledgeKeys.all, 'list'] as const,
  list: (filters: PledgeFilters) => [...pledgeKeys.lists(), filters] as const,
  details: () => [...pledgeKeys.all, 'detail'] as const,
  detail: (id: string) => [...pledgeKeys.details(), id] as const,
  stats: () => [...pledgeKeys.all, 'stats'] as const,
  reports: () => [...pledgeKeys.all, 'reports'] as const,
};

export function usePledgeListQuery(filters: PledgeFilters = {}) {
  return useQuery<Pledge[]>({
    queryKey: pledgeKeys.list(filters),
    queryFn: () => pledgeApi.list(filters),
    staleTime: 60_000,
  });
}

export function usePledgeQuery(id: string) {
  return useQuery<PledgeWithInstallments>({
    queryKey: pledgeKeys.detail(id),
    queryFn: () => pledgeApi.getById(id),
    enabled: !!id,
    staleTime: 60_000,
  });
}

export function usePledgeStatsQuery() {
  return useQuery<PledgeStats>({
    queryKey: pledgeKeys.stats(),
    queryFn: () => pledgeApi.getStats(),
    staleTime: 120_000,
  });
}

export function usePledgeReportsQuery() {
  return useQuery<PledgeReport[]>({
    queryKey: pledgeKeys.reports(),
    queryFn: () => pledgeApi.getReports(),
    staleTime: 120_000,
  });
}

export function usePledgePortalQuery(token: string) {
  return useQuery<PortalPledge>({
    queryKey: ['pledge-portal', token],
    queryFn: () => pledgePortalApi.getByToken(token),
    enabled: !!token,
  });
}
