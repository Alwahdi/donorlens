import { apiClient } from '../client';
import type { Donor, CreateDonorInput, UpdateDonorInput, DonorListFilters } from '../types/donors';

const BASE = '/api/contacts';

export const donorApi = {
  async list(filters: DonorListFilters = {}): Promise<Donor[]> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.search) params.set('search', filters.search);
    if (filters.donorStatus) params.set('donorStatus', filters.donorStatus);
    if (filters.tag) params.set('tag', filters.tag);
    const qs = params.toString();

    const data = await apiClient.get<Donor[]>(`${BASE}${qs ? `?${qs}` : ''}`);
    return Array.isArray(data) ? data : [];
  },

  async getById(id: string): Promise<Donor> {
    return apiClient.get<Donor>(`${BASE}/${id}`);
  },

  create(data: CreateDonorInput, idempotencyKey?: string): Promise<Donor> {
    return apiClient.post<Donor>(BASE, data, {
      headers: { 'Idempotency-Key': idempotencyKey ?? crypto.randomUUID() },
    });
  },

  update(id: string, data: UpdateDonorInput): Promise<Donor> {
    return apiClient.put<Donor>(`${BASE}/${id}`, data);
  },

  delete(id: string): Promise<void> {
    return apiClient.delete<void>(`${BASE}/${id}`);
  },
};
