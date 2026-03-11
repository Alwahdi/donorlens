import { apiClient } from '../client.js';
import type {
  Pledge,
  PledgeWithInstallments,
  CreatePledgeInput,
  UpdatePledgeInput,
  RecordPledgePaymentInput,
  PledgeFilters,
  PledgeStats,
  PledgeReport,
  PortalPledge,
  PortalPaymentIntent,
} from '../types/pledges.js';

const BASE = '/api/pledges';

export const pledgeApi = {
  async list(filters: PledgeFilters = {}): Promise<Pledge[]> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.status) params.set('status', filters.status);
    if (filters.contactId) params.set('contactId', filters.contactId);
    if (filters.campaignId) params.set('campaignId', filters.campaignId);
    if (filters.search) params.set('search', filters.search);
    const qs = params.toString();
    const data = await apiClient.get<Pledge[]>(`${BASE}${qs ? `?${qs}` : ''}`);
    return Array.isArray(data) ? data : [];
  },

  getById(id: string): Promise<PledgeWithInstallments> {
    return apiClient.get<PledgeWithInstallments>(`${BASE}/${id}`);
  },

  create(data: CreatePledgeInput, idempotencyKey?: string): Promise<Pledge> {
    return apiClient.post<Pledge>(BASE, data, {
      headers: { 'Idempotency-Key': idempotencyKey ?? crypto.randomUUID() },
    });
  },

  update(id: string, data: UpdatePledgeInput): Promise<Pledge> {
    return apiClient.put<Pledge>(`${BASE}/${id}`, data);
  },

  delete(id: string): Promise<void> {
    return apiClient.delete<void>(`${BASE}/${id}`);
  },

  recordPayment(id: string, data: RecordPledgePaymentInput): Promise<Pledge> {
    return apiClient.post<Pledge>(`${BASE}/${id}/payments`, data, {
      headers: { 'Idempotency-Key': crypto.randomUUID() },
    });
  },

  getStats(): Promise<PledgeStats> {
    return apiClient.get<PledgeStats>(`${BASE}/stats`);
  },

  getReports(): Promise<PledgeReport[]> {
    return apiClient.get<PledgeReport[]>(`${BASE}/reports`);
  },

  generatePortalLink(id: string): Promise<{ token: string; expiresAt: string }> {
    return apiClient.post<{ token: string; expiresAt: string }>(`${BASE}/${id}/portal-link`, {});
  },
};

export const pledgePortalApi = {
  getByToken(token: string): Promise<PortalPledge> {
    return apiClient.get<PortalPledge>(`/public/pledge-portal/${token}`);
  },

  createPaymentIntent(token: string, installmentId: string): Promise<PortalPaymentIntent> {
    return apiClient.post<PortalPaymentIntent>(
      `/public/pledge-portal/${token}/create-payment-intent`,
      { installmentId }
    );
  },

  confirmPayment(
    token: string,
    installmentId: string,
    stripePaymentIntentId: string
  ): Promise<PortalPledge> {
    return apiClient.post<PortalPledge>(`/public/pledge-portal/${token}/confirm-payment`, {
      installmentId,
      stripePaymentIntentId,
    });
  },

  recordPayment(token: string, installmentId: string, amount: number): Promise<PortalPledge> {
    return apiClient.post<PortalPledge>(`/public/pledge-portal/${token}/record-payment`, {
      installmentId,
      amount,
    });
  },
};
