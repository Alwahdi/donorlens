import { apiClient } from '../client';
import type {
  Campaign,
  CampaignRecord,
  CreateCampaignInput,
  UpdateCampaignInput,
  CampaignListFilters,
  CampaignBulkStatusChangeInput,
  CampaignBulkStatusChangeResult,
  CampaignSaveAsTemplateInput,
  CampaignActivityEntry,
} from '../types/campaigns';
import { mapCampaign } from '../types/campaigns';

const BASE = '/api/campaigns';

function buildQueryString(filters: Record<string, any>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value));
    }
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export const campaignApi = {
  // ─── Core CRUD ──────────────────────────────────────────────────────────────

  async list(filters: CampaignListFilters = {}): Promise<Campaign[]> {
    const qs = buildQueryString(filters);
    const records = await apiClient.get<CampaignRecord[]>(`${BASE}${qs}`);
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

  // ─── Bulk Operations ────────────────────────────────────────────────────────

  bulkStatusChange(data: CampaignBulkStatusChangeInput): Promise<CampaignBulkStatusChangeResult> {
    return apiClient.post<CampaignBulkStatusChangeResult>(`${BASE}/bulk/status`, data);
  },

  // ─── Templates ──────────────────────────────────────────────────────────────

  async listTemplates(filters: { page?: number; limit?: number } = {}): Promise<Campaign[]> {
    const qs = buildQueryString(filters);
    const records = await apiClient.get<CampaignRecord[]>(`${BASE}/templates${qs}`);
    return Array.isArray(records) ? records.map(mapCampaign) : [];
  },

  saveAsTemplate(id: string, data: CampaignSaveAsTemplateInput, idempotencyKey?: string): Promise<Campaign> {
    return apiClient
      .post<CampaignRecord>(`${BASE}/${id}/save-as-template`, data, {
        headers: { 'Idempotency-Key': idempotencyKey ?? crypto.randomUUID() },
      })
      .then(mapCampaign);
  },

  createFromTemplate(templateId: string, overrides: CreateCampaignInput, idempotencyKey?: string): Promise<Campaign> {
    return apiClient
      .post<CampaignRecord>(`${BASE}/templates/${templateId}/create`, overrides, {
        headers: { 'Idempotency-Key': idempotencyKey ?? crypto.randomUUID() },
      })
      .then(mapCampaign);
  },

  deleteTemplate(templateId: string): Promise<void> {
    return apiClient.delete<void>(`${BASE}/templates/${templateId}`);
  },

  // ─── Activity Log ───────────────────────────────────────────────────────────

  async getActivity(id: string, params: { limit?: number; offset?: number } = {}): Promise<CampaignActivityEntry[]> {
    const qs = buildQueryString(params);
    return apiClient.get<CampaignActivityEntry[]>(`${BASE}/${id}/activity${qs}`);
  },
};
