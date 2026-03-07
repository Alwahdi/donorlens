import { apiClient, API_BASE_URL } from '../client.js';
import type { Donation, CreateDonationInput, UpdateDonationInput, DonationListFilters } from '../types/donations.js';

const BASE = '/api/donations';

export const donationApi = {
  async list(filters: DonationListFilters = {}): Promise<Donation[]> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.search) params.set('search', filters.search);
    if (filters.contactId) params.set('contactId', filters.contactId);
    if (filters.campaignId) params.set('campaignId', filters.campaignId);
    if (filters.isRecurring !== undefined) params.set('isRecurring', String(filters.isRecurring));
    if (filters.status) params.set('status', filters.status);
    if (filters.from) params.set('from', filters.from);
    if (filters.to) params.set('to', filters.to);
    const qs = params.toString();

    const data = await apiClient.get<Donation[]>(`${BASE}${qs ? `?${qs}` : ''}`);
    return Array.isArray(data) ? data : [];
  },

  async getById(id: string): Promise<Donation> {
    return apiClient.get<Donation>(`${BASE}/${id}`);
  },

  create(data: CreateDonationInput, idempotencyKey?: string): Promise<Donation> {
    return apiClient.post<Donation>(BASE, data, {
      headers: { 'Idempotency-Key': idempotencyKey ?? crypto.randomUUID() },
    });
  },

  update(id: string, data: UpdateDonationInput): Promise<Donation> {
    return apiClient.put<Donation>(`${BASE}/${id}`, data);
  },

  delete(id: string): Promise<void> {
    return apiClient.delete<void>(`${BASE}/${id}`);
  },

  resendReceipt(id: string): Promise<{ sentTo: string }> {
    return apiClient.post<{ sentTo: string }>(`${BASE}/${id}/resend-receipt`, {});
  },

  async getReceipt(id: string): Promise<string> {
    const response = await fetch(`${API_BASE_URL}${BASE}/${id}/receipt.pdf`, {
      credentials: 'include',
    });
    if (!response.ok) throw new Error('Failed to download receipt');
    const blob = await response.blob();
    return URL.createObjectURL(blob);
  },
};
