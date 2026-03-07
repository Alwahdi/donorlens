import { useQuery } from '@tanstack/react-query';
import { donationApi } from '../api/donations.js';
import type { Donation, DonationListFilters } from '../types/donations.js';

export const donationKeys = {
  all: ['donations'] as const,
  lists: () => [...donationKeys.all, 'list'] as const,
  list: (filters: DonationListFilters) => [...donationKeys.lists(), filters] as const,
  details: () => [...donationKeys.all, 'detail'] as const,
  detail: (id: string) => [...donationKeys.details(), id] as const,
  byContact: (contactId: string) => [...donationKeys.all, 'contact', contactId] as const,
  byCampaign: (campaignId: string) => [...donationKeys.all, 'campaign', campaignId] as const,
  recurring: () => [...donationKeys.all, 'recurring'] as const,
};

export function useDonationListQuery(filters: DonationListFilters = {}) {
  return useQuery<Donation[]>({
    queryKey: donationKeys.list(filters),
    queryFn: () => donationApi.list(filters),
    staleTime: 60 * 1000,
  });
}

export function useDonationQuery(id: string) {
  return useQuery<Donation>({
    queryKey: donationKeys.detail(id),
    queryFn: () => donationApi.getById(id),
    enabled: !!id,
    staleTime: 60 * 1000,
  });
}

export function useDonationsByContactQuery(contactId: string | undefined) {
  return useQuery<Donation[]>({
    queryKey: donationKeys.byContact(contactId!),
    queryFn: () => donationApi.list({ contactId: contactId!, limit: 100 }),
    enabled: !!contactId,
    staleTime: 60 * 1000,
  });
}

export function useDonationsByCampaignQuery(campaignId: string | undefined) {
  return useQuery<Donation[]>({
    queryKey: donationKeys.byCampaign(campaignId!),
    queryFn: () => donationApi.list({ campaignId: campaignId!, limit: 100 }),
    enabled: !!campaignId,
    staleTime: 60 * 1000,
  });
}

export function useRecurringDonationsQuery() {
  return useQuery<Donation[]>({
    queryKey: donationKeys.recurring(),
    queryFn: () => donationApi.list({ isRecurring: true, limit: 100 }),
    staleTime: 60 * 1000,
  });
}
