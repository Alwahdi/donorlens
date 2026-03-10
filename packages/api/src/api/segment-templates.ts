import { apiClient } from '../client';
import type {
  SegmentTemplate,
  CreateSegmentTemplateInput,
  UpdateSegmentTemplateInput,
  SegmentTemplateFilters,
} from '../types/segment-templates';

const BASE = '/api/segments/templates';

export const segmentTemplateApi = {
  async list(filters: SegmentTemplateFilters = {}): Promise<SegmentTemplate[]> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.category) params.set('category', filters.category);
    const qs = params.toString();
    const records = await apiClient.get<SegmentTemplate[]>(`${BASE}${qs ? `?${qs}` : ''}`);
    return Array.isArray(records) ? records : [];
  },

  getById(id: string): Promise<SegmentTemplate> {
    return apiClient.get<SegmentTemplate>(`${BASE}/${id}`);
  },

  create(data: CreateSegmentTemplateInput): Promise<SegmentTemplate> {
    return apiClient.post<SegmentTemplate>(BASE, data, {
      headers: { 'Idempotency-Key': crypto.randomUUID() },
    });
  },

  update(id: string, data: UpdateSegmentTemplateInput): Promise<SegmentTemplate> {
    return apiClient.put<SegmentTemplate>(`${BASE}/${id}`, data);
  },

  delete(id: string): Promise<void> {
    return apiClient.delete<void>(`${BASE}/${id}`);
  },

  use(id: string): Promise<SegmentTemplate> {
    return apiClient.post<SegmentTemplate>(`${BASE}/${id}/use`, {});
  },
};
