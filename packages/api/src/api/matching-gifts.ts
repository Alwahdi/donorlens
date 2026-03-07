import { apiClient } from '../client.js';
import type {
  MatchingGiftRequest, MatchingGiftCompany, MatchingGiftStats,
  CreateMatchRequestInput, UpdateMatchStatusInput, RecordMatchReceivedInput,
  MatchRequestFilters, CreateCompanyInput, UpdateCompanyInput,
} from '../types/matching-gifts.js';

const BASE = '/api/matching-gifts';

export const matchingGiftApi = {
  async list(filters: MatchRequestFilters = {}): Promise<MatchingGiftRequest[]> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.status) params.set('status', filters.status);
    if (filters.companyId) params.set('companyId', filters.companyId);
    if (filters.contactId) params.set('contactId', filters.contactId);
    if (filters.donationId) params.set('donationId', filters.donationId);
    if (filters.search) params.set('search', filters.search);
    const qs = params.toString();
    const data = await apiClient.get<MatchingGiftRequest[]>(`${BASE}${qs ? `?${qs}` : ''}`);
    return Array.isArray(data) ? data : [];
  },

  getById(id: string): Promise<MatchingGiftRequest> {
    return apiClient.get<MatchingGiftRequest>(`${BASE}/${id}`);
  },

  create(data: CreateMatchRequestInput, idempotencyKey?: string): Promise<MatchingGiftRequest> {
    return apiClient.post<MatchingGiftRequest>(BASE, data, {
      headers: { 'Idempotency-Key': idempotencyKey ?? crypto.randomUUID() },
    });
  },

  updateStatus(id: string, data: UpdateMatchStatusInput): Promise<MatchingGiftRequest> {
    return apiClient.patch<MatchingGiftRequest>(`${BASE}/${id}/status`, data);
  },

  recordReceived(id: string, data: RecordMatchReceivedInput): Promise<MatchingGiftRequest> {
    return apiClient.post<MatchingGiftRequest>(`${BASE}/${id}/record-received`, data, {
      headers: { 'Idempotency-Key': crypto.randomUUID() },
    });
  },

  getStats(): Promise<MatchingGiftStats> {
    return apiClient.get<MatchingGiftStats>(`${BASE}/stats`);
  },

  // Company management
  async listCompanies(page = 1, limit = 50): Promise<MatchingGiftCompany[]> {
    const data = await apiClient.get<MatchingGiftCompany[]>(`${BASE}/companies?page=${page}&limit=${limit}`);
    return Array.isArray(data) ? data : [];
  },

  createCompany(data: CreateCompanyInput): Promise<MatchingGiftCompany> {
    return apiClient.post<MatchingGiftCompany>(`${BASE}/companies`, data);
  },

  updateCompany(id: string, data: UpdateCompanyInput): Promise<MatchingGiftCompany> {
    return apiClient.put<MatchingGiftCompany>(`${BASE}/companies/${id}`, data);
  },
};

// Public API (no auth)
export const publicMatchingGiftApi = {
  async searchCompanies(q: string, limit = 10): Promise<MatchingGiftCompany[]> {
    const data = await apiClient.get<MatchingGiftCompany[]>(`/public/matching-gifts/companies/search?q=${encodeURIComponent(q)}&limit=${limit}`);
    return Array.isArray(data) ? data : [];
  },

  getCompany(id: string): Promise<MatchingGiftCompany> {
    return apiClient.get<MatchingGiftCompany>(`/public/matching-gifts/companies/${id}`);
  },
};
