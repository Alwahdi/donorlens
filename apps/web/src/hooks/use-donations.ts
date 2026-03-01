import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { API_CONFIG } from '@/lib/api-client';
import { getAvatarColor } from '@/lib/avatar';

export interface Donation {
  id: string;
  amount: number;
  currency: string;
  date: string;
  status: 'completed' | 'pending' | 'failed' | 'refunded';
  paymentMethod: 'card' | 'bank' | 'cash' | 'check';
  receiptNumber?: string;
  donorName: string;
  initials: string;
  avatarColor: string;
  campaign?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  notes?: string;
  contactId?: string;
  campaignId?: string;
  isRecurring?: boolean;
  recurringFrequency?: string;
  stripeSubscriptionId?: string;
  createdAt?: string;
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

function mapDonation(d: any): Donation {
  const firstName = d.firstName || '';
  const lastName = d.lastName || '';
  const donorName = `${firstName} ${lastName}`.trim() || 'Unknown Donor';
  const init = ((firstName[0] || '') + (lastName[0] || '')).toUpperCase() || '?';

  return {
    ...d,
    donorName,
    firstName,
    lastName,
    initials: init,
    avatarColor: getAvatarColor(donorName),
    campaign: d.campaignName || d.campaign_name,
    isRecurring: d.isRecurring ?? d.is_recurring ?? false,
    recurringFrequency: d.recurringFrequency ?? d.recurring_frequency ?? undefined,
    stripeSubscriptionId: d.stripeSubscriptionId ?? d.stripe_subscription_id ?? undefined,
  };
}

async function fetchDonations(): Promise<Donation[]> {
  const res = await fetch(`${API_CONFIG.baseURL}/api/donations?limit=100`, {
    headers: { ...API_CONFIG.headers },
    credentials: API_CONFIG.credentials,
  });
  if (!res.ok) throw new Error('Failed to fetch donations');
  const json = await res.json();
  return (json.data || []).map(mapDonation);
}

async function fetchDonation(id: string): Promise<Donation> {
  const res = await fetch(`${API_CONFIG.baseURL}/api/donations/${id}`, {
    headers: { ...API_CONFIG.headers },
    credentials: API_CONFIG.credentials,
  });
  if (!res.ok) throw new Error('Failed to fetch donation');
  const json = await res.json();
  return mapDonation(json.data);
}

async function createDonation(data: CreateDonationValues) {
  const res = await fetch(`${API_CONFIG.baseURL}/api/donations`, {
    method: 'POST',
    headers: { ...API_CONFIG.headers },
    credentials: API_CONFIG.credentials,
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to create donation');
  return res.json();
}

async function deleteDonationApi(id: string) {
  const res = await fetch(`${API_CONFIG.baseURL}/api/donations/${id}`, {
    method: 'DELETE',
    headers: { ...API_CONFIG.headers },
    credentials: API_CONFIG.credentials,
  });
  if (!res.ok) throw new Error('Failed to delete donation');
  return true;
}

export function useDonations() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['donations'],
    queryFn: fetchDonations,
  });

  const createMutation = useMutation({
    mutationFn: createDonation,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['donations'] });
      toast.success('Donation recorded successfully');
    },
    onError: (error) => {
      toast.error(`Failed to record donation: ${error.message}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteDonationApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['donations'] });
      toast.success('Donation deleted');
    },
    onError: (error) => {
      toast.error(`Failed to delete donation: ${error.message}`);
    },
  });

  return {
    donations: query.data || [],
    isLoading: query.isLoading,
    isError: query.isError,
    createDonation: createMutation.mutateAsync,
    deleteDonation: deleteMutation.mutateAsync,
  };
}

export function useDonation(id: string) {
  return useQuery({
    queryKey: ['donations', id],
    queryFn: () => fetchDonation(id),
    enabled: !!id,
  });
}

async function fetchDonationsFiltered(params: Record<string, string>): Promise<Donation[]> {
  const qs = new URLSearchParams({ limit: '100', ...params }).toString();
  const res = await fetch(`${API_CONFIG.baseURL}/api/donations?${qs}`, {
    headers: { ...API_CONFIG.headers },
    credentials: API_CONFIG.credentials,
  });
  if (!res.ok) throw new Error('Failed to fetch donations');
  const json = await res.json();
  return (json.data || []).map(mapDonation);
}

async function cancelRecurringDonationApi(subscriptionId: string) {
  const res = await fetch(`${API_CONFIG.baseURL}/api/payments/recurring/${subscriptionId}`, {
    method: 'DELETE',
    headers: { ...API_CONFIG.headers },
    credentials: API_CONFIG.credentials,
  });
  if (!res.ok) throw new Error('Failed to cancel recurring donation');
  return true;
}

export function useDonationsByContact(contactId: string | undefined) {
  return useQuery({
    queryKey: ['donations', 'contact', contactId],
    queryFn: () => fetchDonationsFiltered({ contactId: contactId! }),
    enabled: !!contactId,
  });
}

export function useDonationsByCampaign(campaignId: string | undefined) {
  return useQuery({
    queryKey: ['donations', 'campaign', campaignId],
    queryFn: () => fetchDonationsFiltered({ campaignId: campaignId! }),
    enabled: !!campaignId,
  });
}

export function useRecurringDonations() {
  return useQuery({
    queryKey: ['donations', 'recurring'],
    queryFn: () => fetchDonationsFiltered({ isRecurring: 'true' }),
  });
}

export function useCancelRecurringDonation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: cancelRecurringDonationApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['donations'] });
      toast.success('Recurring donation cancelled');
    },
    onError: (error) => {
      toast.error(`Failed to cancel: ${error.message}`);
    },
  });
}
