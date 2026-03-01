import { apiClient } from '../client';
import type {
  Campaign,
  CampaignRecord,
  CreateCampaignInput,
  UpdateCampaignInput,
  CampaignListFilters,
} from '../types/campaigns';
import { mapCampaign } from '../types/campaigns';

const BASE = '/api/campaigns';

export const campaignApi = {
  async list(filters: CampaignListFilters = {}): Promise<Campaign[]> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.search) params.set('search', filters.search);
    if (filters.status) params.set('status', filters.status);
    const qs = params.toString();
    // apiClient auto-unwraps { success, data } → returns the array directly
    const records = await apiClient.get<CampaignRecord[]>(`${BASE}${qs ? `?${qs}` : ''}`);
    return Array.isArray(records) ? records.map(mapCampaign) : [];
  },

  async getById(id: string): Promise<Campaign> {
    const record = await apiClient.get<CampaignRecord>(`${BASE}/${id}`);
    return mapCampaign(record);
  },

  create(data: CreateCampaignInput, idempotencyKey?: string): Promise<Campaign> {
    return apiClient
      .post<CampaignRecord>(BASE, data, {
        headers: { 'Idempotency-Key': idempotencyKey ?? crypto.randomUUID() },
      })
      .then(mapCampaign);
  },

  update(id: string, data: UpdateCampaignInput): Promise<Campaign> {
    return apiClient.put<CampaignRecord>(`${BASE}/${id}`, data).then(mapCampaign);
  },

  delete(id: string): Promise<void> {
    return apiClient.delete<void>(`${BASE}/${id}`);
  },

  clone(id: string, idempotencyKey?: string): Promise<Campaign> {
    return apiClient
      .post<CampaignRecord>(`${BASE}/${id}/clone`, {}, {
        headers: { 'Idempotency-Key': idempotencyKey ?? crypto.randomUUID() },
      })
      .then(mapCampaign);
  },
};
