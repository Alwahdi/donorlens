import { apiClient } from '../client';
import type {
  EmailCampaign,
  EmailCampaignRecord,
  EmailCampaignStats,
  EmailCampaignSend,
  EmailCampaignListFilters,
  CreateEmailCampaignInput,
  UpdateEmailCampaignInput,
  EmailTemplate,
  EmailTemplateListFilters,
  CreateEmailTemplateInput,
  UpdateEmailTemplateInput,
  EmailValidationResult,
  CampaignVariant,
  CreateVariantInput,
  CommunicationAnalytics,
  CampaignRecipient,
  SuppressionEntry,
  SuppressionStats,
} from '../types/communications';
import { mapEmailCampaign } from '../types/communications';

const BASE = '/api/communications/campaigns';
const TEMPLATES_BASE = '/api/communications/templates';
const ANALYTICS_BASE = '/api/communications/analytics';
const SUPPRESSION_BASE = '/api/communications/suppression';
const PREFERENCES_BASE = '/api/communications/preferences';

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

  // Templates
  async listTemplates(filters: EmailTemplateListFilters = {}): Promise<EmailTemplate[]> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.category) params.set('category', filters.category);
    if (filters.search) params.set('search', filters.search);
    const qs = params.toString();
    return apiClient.get<EmailTemplate[]>(`${TEMPLATES_BASE}${qs ? `?${qs}` : ''}`);
  },

  async getTemplate(id: string): Promise<EmailTemplate> {
    return apiClient.get<EmailTemplate>(`${TEMPLATES_BASE}/${id}`);
  },

  createTemplate(data: CreateEmailTemplateInput): Promise<EmailTemplate> {
    return apiClient.post<EmailTemplate>(TEMPLATES_BASE, data);
  },

  updateTemplate(id: string, data: UpdateEmailTemplateInput): Promise<EmailTemplate> {
    return apiClient.put<EmailTemplate>(`${TEMPLATES_BASE}/${id}`, data);
  },

  deleteTemplate(id: string): Promise<void> {
    return apiClient.delete<void>(`${TEMPLATES_BASE}/${id}`);
  },

  // Campaign Actions
  cloneCampaign(id: string): Promise<EmailCampaign> {
    return apiClient.post<EmailCampaignRecord>(`${BASE}/${id}/clone`, {}).then(mapEmailCampaign);
  },

  saveAsTemplate(id: string, data: { name: string; description?: string; category?: string }): Promise<EmailTemplate> {
    return apiClient.post<EmailTemplate>(`${BASE}/${id}/save-as-template`, data);
  },

  sendTestEmail(id: string, email: string): Promise<{ message: string }> {
    return apiClient.post<{ message: string }>(`${BASE}/${id}/test`, { email });
  },

  validateCampaign(id: string): Promise<EmailValidationResult> {
    return apiClient.get<EmailValidationResult>(`${BASE}/${id}/validate`);
  },

  // A/B Variants
  createVariant(campaignId: string, data: CreateVariantInput): Promise<CampaignVariant> {
    return apiClient.post<CampaignVariant>(`${BASE}/${campaignId}/variants`, data);
  },

  async getVariants(campaignId: string): Promise<CampaignVariant[]> {
    return apiClient.get<CampaignVariant[]>(`${BASE}/${campaignId}/variants`);
  },

  deleteVariant(campaignId: string, variantId: string): Promise<void> {
    return apiClient.delete<void>(`${BASE}/${campaignId}/variants/${variantId}`);
  },

  selectWinner(campaignId: string, variantId: string): Promise<void> {
    return apiClient.post<void>(`${BASE}/${campaignId}/variants/${variantId}/select-winner`, {});
  },

  // Analytics
  async getAnalytics(filters: { from?: string; to?: string } = {}): Promise<CommunicationAnalytics> {
    const params = new URLSearchParams();
    if (filters.from) params.set('from', filters.from);
    if (filters.to) params.set('to', filters.to);
    const qs = params.toString();
    return apiClient.get<CommunicationAnalytics>(`${ANALYTICS_BASE}${qs ? `?${qs}` : ''}`);
  },

  async getCampaignRecipients(id: string, filters: { page?: number; limit?: number; status?: string } = {}): Promise<{ data: CampaignRecipient[]; pagination: any }> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.status) params.set('status', filters.status);
    const qs = params.toString();
    return apiClient.get(`${BASE}/${id}/recipients${qs ? `?${qs}` : ''}`);
  },

  // Suppression
  async listSuppression(filters: { page?: number; limit?: number; reason?: string } = {}): Promise<{ data: SuppressionEntry[]; pagination: any }> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.reason) params.set('reason', filters.reason);
    const qs = params.toString();
    return apiClient.get(`${SUPPRESSION_BASE}${qs ? `?${qs}` : ''}`);
  },

  async getSuppressionStats(): Promise<SuppressionStats> {
    return apiClient.get<SuppressionStats>(`${SUPPRESSION_BASE}/stats`);
  },

  suppressEmail(email: string): Promise<void> {
    return apiClient.post<void>(SUPPRESSION_BASE, { email, reason: 'manual' });
  },

  unsuppressEmail(email: string): Promise<void> {
    return apiClient.delete<void>(`${SUPPRESSION_BASE}/${encodeURIComponent(email)}`);
  },

  bulkUnsuppress(emails: string[]): Promise<void> {
    return apiClient.post<void>(`${SUPPRESSION_BASE}/bulk-unsuppress`, { emails });
  },

  // Preferences
  async listPreferences(filters: { page?: number; limit?: number } = {}): Promise<{ data: any[]; pagination: any }> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    const qs = params.toString();
    return apiClient.get(`${PREFERENCES_BASE}${qs ? `?${qs}` : ''}`);
  },

  updatePreference(contactId: string, emailOptedOut: boolean): Promise<void> {
    return apiClient.put<void>(`${PREFERENCES_BASE}/${contactId}`, { email_opted_out: emailOptedOut });
  },
};
