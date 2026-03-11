import { apiClient } from '../client.js';
import type {
  RecurringDonation,
  RecurringDonationFilters,
  RecurringDonationMetrics,
  CreateRecurringDonationInput,
  CreateRecurringDonationResult,
  SendSetupEmailInput,
  PortalSubscription,
} from '../types/recurring-donations.js';

const BASE = '/api/recurring-donations';

export const recurringDonationApi = {
  list(filters: RecurringDonationFilters = {}): Promise<RecurringDonation[]> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.status) params.set('status', filters.status);
    if (filters.frequency) params.set('frequency', filters.frequency);
    if (filters.dunningStage) params.set('dunningStage', filters.dunningStage);
    if (filters.search) params.set('search', filters.search);
    const qs = params.toString();
    return apiClient
      .get<RecurringDonation[]>(`${BASE}${qs ? `?${qs}` : ''}`)
      .then((d) => (Array.isArray(d) ? d : []));
  },

  getById(id: string): Promise<RecurringDonation> {
    return apiClient.get<RecurringDonation>(`${BASE}/${id}`);
  },

  getMetrics(): Promise<RecurringDonationMetrics> {
    return apiClient.get<RecurringDonationMetrics>(`${BASE}/metrics`);
  },

  create(input: CreateRecurringDonationInput): Promise<CreateRecurringDonationResult> {
    return apiClient.post<CreateRecurringDonationResult>(BASE, input);
  },

  retryPayment(id: string): Promise<{ success: boolean }> {
    return apiClient.post<{ success: boolean }>(`${BASE}/${id}/retry`, {});
  },

  pause(id: string, resumeAt?: string): Promise<{ success: boolean }> {
    return apiClient.post<{ success: boolean }>(`${BASE}/${id}/pause`, { resumeAt });
  },

  resume(id: string): Promise<{ success: boolean }> {
    return apiClient.post<{ success: boolean }>(`${BASE}/${id}/resume`, {});
  },

  cancel(id: string, reason?: string, immediate?: boolean): Promise<void> {
    return apiClient.delete<void>(`${BASE}/${id}`, { body: JSON.stringify({ reason, immediate }) });
  },

  generatePortalLink(id: string): Promise<{ token: string; expiresAt: string }> {
    return apiClient.post<{ token: string; expiresAt: string }>(`${BASE}/${id}/portal-link`, {});
  },

  sendSetupEmail(id: string, input: SendSetupEmailInput): Promise<{ success: boolean }> {
    return apiClient.post<{ success: boolean }>(`${BASE}/${id}/send-setup-email`, input);
  },
};

export const donorPortalApi = {
  getSubscription(token: string): Promise<PortalSubscription> {
    return apiClient.get<PortalSubscription>(`/public/donor-portal/${token}`);
  },

  updateAmount(token: string, amountCents: number): Promise<{ success: boolean }> {
    return apiClient.post<{ success: boolean }>(`/public/donor-portal/${token}/update-amount`, {
      amountCents,
    });
  },

  pause(token: string): Promise<{ success: boolean }> {
    return apiClient.post<{ success: boolean }>(`/public/donor-portal/${token}/pause`, {});
  },

  resume(token: string): Promise<{ success: boolean }> {
    return apiClient.post<{ success: boolean }>(`/public/donor-portal/${token}/resume`, {});
  },

  cancel(token: string, reason?: string): Promise<{ success: boolean }> {
    return apiClient.post<{ success: boolean }>(`/public/donor-portal/${token}/cancel`, { reason });
  },
};
