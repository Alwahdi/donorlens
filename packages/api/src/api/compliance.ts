import { apiClient } from '../client.js';
import type {
  DataRequest,
  ConsentRecord,
  DataRetentionPolicy,
  UpdateConsentInput,
  UpsertRetentionPolicyInput,
} from '../types/compliance.js';

const BASE = '/api/compliance';

export const complianceApi = {
  async listDataRequests(params: { limit?: number; offset?: number } = {}): Promise<DataRequest[]> {
    const qs = new URLSearchParams();
    if (params.limit) qs.set('limit', String(params.limit));
    if (params.offset) qs.set('offset', String(params.offset));
    const query = qs.toString();
    const data = await apiClient.get<DataRequest[]>(
      `${BASE}/data-requests${query ? `?${query}` : ''}`
    );
    return Array.isArray(data) ? data : [];
  },

  async getDataRequest(id: string): Promise<DataRequest> {
    return apiClient.get<DataRequest>(`${BASE}/data-requests/${id}`);
  },

  async createExportRequest(contactId: string): Promise<{ request: DataRequest; data: unknown }> {
    return apiClient.post(`${BASE}/data-requests/export`, { contactId, type: 'export' });
  },

  async createErasureRequest(contactId: string): Promise<DataRequest> {
    return apiClient.post<DataRequest>(`${BASE}/data-requests/erasure`, {
      contactId,
      type: 'erasure',
    });
  },

  async getConsentsForContact(contactId: string): Promise<ConsentRecord[]> {
    return apiClient.get<ConsentRecord[]>(`${BASE}/consent/${contactId}`);
  },

  async updateConsent(input: UpdateConsentInput): Promise<ConsentRecord> {
    return apiClient.post<ConsentRecord>(`${BASE}/consent`, {
      ...input,
      source: input.source ?? 'dashboard',
    });
  },

  async getRetentionPolicies(): Promise<DataRetentionPolicy[]> {
    return apiClient.get<DataRetentionPolicy[]>(`${BASE}/retention-policies`);
  },

  async upsertRetentionPolicy(input: UpsertRetentionPolicyInput): Promise<DataRetentionPolicy> {
    return apiClient.put<DataRetentionPolicy>(`${BASE}/retention-policies`, input);
  },
};
