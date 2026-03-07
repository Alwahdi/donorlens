import { apiClient } from '../client.js';
import type { RecurringDonation, RecurringDonationFilters, RecurringDonationMetrics, PortalSubscription } from '../types/recurring-donations.js';

const BASE = '/api/recurring-donations';

export const recurringDonationApi = {
  async list(filters: RecurringDonationFilters = {}): Promise<RecurringDonation[]> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.status) params.set('status', filters.status);
    if (filters.contactId) params.set('contactId', filters.contactId);
    if (filters.search) params.set('search', filters.search);
    const qs = params.toString();
    const data = await apiClient.get<RecurringDonation[]>(`${BASE}${qs ? `?${qs}` : ''}`);
    return Array.isArray(data) ? data : [];
  },

  getById(id: string): Promise<RecurringDonation> {
    return apiClient.get<RecurringDonation>(`${BASE}/${id}`);
  },

  getMetrics(): Promise<RecurringDonationMetrics> {
    return apiClient.get<RecurringDonationMetrics>(`${BASE}/metrics`);
  },

  retryPayment(id: string): Promise<RecurringDonation> {
    return apiClient.post<RecurringDonation>(`${BASE}/${id}/retry`, {});
  },

  pause(id: string, reason?: string): Promise<RecurringDonation> {
    return apiClient.post<RecurringDonation>(`${BASE}/${id}/pause`, { reason });
  },

  resume(id: string): Promise<RecurringDonation> {
    return apiClient.post<RecurringDonation>(`${BASE}/${id}/resume`, {});
  },

  cancel(id: string, reason?: string): Promise<RecurringDonation> {
    return apiClient.delete<RecurringDonation>(`${BASE}/${id}`, { body: JSON.stringify({ reason }) });
  },

  generatePortalLink(id: string): Promise<{ url: string; expiresAt: string }> {
    return apiClient.post<{ url: string; expiresAt: string }>(`${BASE}/${id}/portal-link`, {});
  },
};

// Public portal API (no auth)
export const donorPortalApi = {
  getSubscription(token: string): Promise<PortalSubscription> {
    return apiClient.get<PortalSubscription>(`/public/donor-portal/${token}`);
  },

  updateAmount(token: string, amountCents: number): Promise<void> {
    return apiClient.put<void>(`/public/donor-portal/${token}/amount`, { amountCents });
  },

  pause(token: string): Promise<void> {
    return apiClient.post<void>(`/public/donor-portal/${token}/pause`, {});
  },

  resume(token: string): Promise<void> {
    return apiClient.post<void>(`/public/donor-portal/${token}/resume`, {});
  },

  cancel(token: string, reason?: string): Promise<void> {
    return apiClient.post<void>(`/public/donor-portal/${token}/cancel`, { reason });
  },
};
