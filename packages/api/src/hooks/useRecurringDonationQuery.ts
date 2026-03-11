import { useQuery } from '@tanstack/react-query';
import { recurringDonationApi, donorPortalApi } from '../api/recurring-donations.js';
import type {
  RecurringDonation,
  RecurringDonationFilters,
  RecurringDonationMetrics,
  PortalSubscription,
} from '../types/recurring-donations.js';

export const recurringDonationKeys = {
  all: ['recurring-donations'] as const,
  lists: () => [...recurringDonationKeys.all, 'list'] as const,
  list: (filters: RecurringDonationFilters) => [...recurringDonationKeys.lists(), filters] as const,
  details: () => [...recurringDonationKeys.all, 'detail'] as const,
  detail: (id: string) => [...recurringDonationKeys.details(), id] as const,
  metrics: () => [...recurringDonationKeys.all, 'metrics'] as const,
};

export function useRecurringDonationListQuery(filters: RecurringDonationFilters = {}) {
  return useQuery<RecurringDonation[]>({
    queryKey: recurringDonationKeys.list(filters),
    queryFn: () => recurringDonationApi.list(filters),
    staleTime: 60_000,
  });
}

export function useRecurringDonationQuery(id: string) {
  return useQuery<RecurringDonation>({
    queryKey: recurringDonationKeys.detail(id),
    queryFn: () => recurringDonationApi.getById(id),
    enabled: !!id,
    staleTime: 60_000,
  });
}

export function useRecurringDonationMetricsQuery() {
  return useQuery<RecurringDonationMetrics>({
    queryKey: recurringDonationKeys.metrics(),
    queryFn: () => recurringDonationApi.getMetrics(),
    staleTime: 120_000,
  });
}

export function useDonorPortalQuery(token: string) {
  return useQuery<PortalSubscription>({
    queryKey: ['donor-portal', token],
    queryFn: () => donorPortalApi.getSubscription(token),
    enabled: !!token,
  });
}
