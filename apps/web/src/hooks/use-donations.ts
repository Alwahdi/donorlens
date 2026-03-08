/**
 * Donation hooks — thin wrappers around @dl/api.
 *
 * Maintains backward-compatible export names used throughout the app.
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getAvatarColor } from '@/lib/avatar';
import {
  donationApi,
  donationKeys,
  type Donation as ApiDonation,
  type CreateDonationInput,
  type DonationListFilters,
} from '@dl/api';
import { paymentApi } from '@dl/api';

export interface Donation extends ApiDonation {
  donorName: string;
  initials: string;
  avatarColor: string;
  campaign?: string;
}

function enrich(d: ApiDonation): Donation {
  const firstName = d.firstName || '';
  const lastName = d.lastName || '';
  const donorName = `${firstName} ${lastName}`.trim() || 'Unknown Donor';
  const init = ((firstName[0] || '') + (lastName[0] || '')).toUpperCase() || '?';

  return {
    ...d,
    donorName,
    initials: init,
    avatarColor: getAvatarColor(donorName),
    campaign: d.campaignName ?? undefined,
  };
}

interface CreateDonationValues {
  donorName: string;
  amount: number;
  date: string;
  paymentMethod: string;
  campaign?: string;
  notes?: string;
  isRecurring?: boolean;
  recurringFrequency?: string;
}

export function useDonations() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: donationKeys.list({}),
    queryFn: async () => {
      const res = await donationApi.list({ limit: 100 });
      const items = Array.isArray(res) ? res : (res as any).data ?? [];
      return items.map(enrich);
    },
  });

  const createMutation = useMutation({
    mutationFn: (data: CreateDonationValues) =>
      donationApi.create(data as CreateDonationInput),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: donationKeys.all });
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      queryClient.invalidateQueries({ queryKey: ['donors'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      toast.success('Donation recorded successfully');
    },
    onError: (error: Error) => {
      toast.error(`Failed to record donation: ${error.message}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => donationApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: donationKeys.all });
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      queryClient.invalidateQueries({ queryKey: ['donors'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      toast.success('Donation deleted');
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete donation: ${error.message}`);
    },
  });

  return {
    donations: query.data || [],
    data: query.data || [],
    isLoading: query.isLoading,
    isError: query.isError,
    createDonation: createMutation.mutateAsync,
    deleteDonation: deleteMutation.mutateAsync,
  };
}

export function useDonation(id: string) {
  return useQuery({
    queryKey: donationKeys.detail(id),
    queryFn: async () => enrich(await donationApi.getById(id)),
    enabled: !!id,
  });
}

export function useDonationsByContact(contactId: string | undefined) {
  return useQuery({
    queryKey: donationKeys.byContact(contactId!),
    queryFn: async () => {
      const res = await donationApi.list({ contactId: contactId!, limit: 100 });
      const items = Array.isArray(res) ? res : (res as any).data ?? [];
      return items.map(enrich);
    },
    enabled: !!contactId,
  });
}

export function useDonationsByCampaign(campaignId: string | undefined) {
  return useQuery({
    queryKey: donationKeys.byCampaign(campaignId!),
    queryFn: async () => {
      const res = await donationApi.list({ campaignId: campaignId!, limit: 100 });
      const items = Array.isArray(res) ? res : (res as any).data ?? [];
      return items.map(enrich);
    },
    enabled: !!campaignId,
  });
}

export function useRecurringDonations() {
  return useQuery({
    queryKey: donationKeys.recurring(),
    queryFn: async () => {
      const res = await donationApi.list({ isRecurring: true, limit: 100 });
      const items = Array.isArray(res) ? res : (res as any).data ?? [];
      return items.map(enrich);
    },
  });
}

export function useCancelRecurringDonation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (subscriptionId: string) =>
      paymentApi.cancelRecurringDonation(subscriptionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: donationKeys.all });
      toast.success('Recurring donation cancelled');
    },
    onError: (error: Error) => {
      toast.error(`Failed to cancel: ${error.message}`);
    },
  });
}

export function useResendReceipt() {
  return useMutation({
    mutationFn: (donationId: string) => donationApi.resendReceipt(donationId),
  });
}
