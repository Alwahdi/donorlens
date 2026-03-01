import { apiClient } from '../client';
import type {
  EmailCampaign,
  EmailCampaignRecord,
  EmailCampaignStats,
  EmailCampaignSend,
  EmailCampaignListFilters,
  CreateEmailCampaignInput,
  UpdateEmailCampaignInput,
} from '../types/communications';
import { mapEmailCampaign } from '../types/communications';

const BASE = '/api/communications/campaigns';

export const communicationApi = {
  async listCampaigns(filters: EmailCampaignListFilters = {}): Promise<EmailCampaign[]> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.search) params.set('search', filters.search);
    if (filters.status) params.set('status', filters.status);
    const qs = params.toString();
    const records = await apiClient.get<EmailCampaignRecord[]>(`${BASE}${qs ? `?${qs}` : ''}`);
    return Array.isArray(records) ? records.map(mapEmailCampaign) : [];
  },

  async getCampaign(id: string): Promise<EmailCampaign> {
    const record = await apiClient.get<EmailCampaignRecord>(`${BASE}/${id}`);
    return mapEmailCampaign(record);
  },

  createCampaign(data: CreateEmailCampaignInput, idempotencyKey?: string): Promise<EmailCampaign> {
    return apiClient
      .post<EmailCampaignRecord>(BASE, data, {
        headers: { 'Idempotency-Key': idempotencyKey ?? crypto.randomUUID() },
      })
      .then(mapEmailCampaign);
  },

  updateCampaign(id: string, data: UpdateEmailCampaignInput): Promise<EmailCampaign> {
    return apiClient.put<EmailCampaignRecord>(`${BASE}/${id}`, data).then(mapEmailCampaign);
  },

  deleteCampaign(id: string): Promise<void> {
    return apiClient.delete<void>(`${BASE}/${id}`);
  },

  sendCampaign(id: string, idempotencyKey?: string): Promise<{ campaignId: string; recipientCount: number; status: string }> {
    return apiClient.post(`${BASE}/${id}/send`, {}, {
      headers: { 'Idempotency-Key': idempotencyKey ?? crypto.randomUUID() },
    });
  },

  async getCampaignStats(id: string): Promise<EmailCampaignStats> {
    return apiClient.get<EmailCampaignStats>(`${BASE}/${id}/stats`);
  },

  async getContactCommunications(contactId: string): Promise<EmailCampaignSend[]> {
    return apiClient.get<EmailCampaignSend[]>(`/api/contacts/${contactId}/communications`);
  },
};
