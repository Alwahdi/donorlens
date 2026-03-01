import { apiClient } from '../client';
import type {
  Segment,
  CreateSegmentInput,
  UpdateSegmentInput,
  SegmentListFilters,
  SegmentPreview,
  RuleGroup,
} from '../types/segments';

const BASE = '/api/segments';

export const segmentApi = {
  async list(filters: SegmentListFilters = {}): Promise<Segment[]> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    const qs = params.toString();
    const records = await apiClient.get<Segment[]>(`${BASE}${qs ? `?${qs}` : ''}`);
    return Array.isArray(records) ? records : [];
  },

  async getById(id: string): Promise<Segment> {
    return apiClient.get<Segment>(`${BASE}/${id}`);
  },

  create(data: CreateSegmentInput, idempotencyKey?: string): Promise<Segment> {
    return apiClient.post<Segment>(BASE, data, {
      headers: { 'Idempotency-Key': idempotencyKey ?? crypto.randomUUID() },
    });
  },

  update(id: string, data: UpdateSegmentInput): Promise<Segment> {
    return apiClient.put<Segment>(`${BASE}/${id}`, data);
  },

  delete(id: string): Promise<void> {
    return apiClient.delete<void>(`${BASE}/${id}`);
  },

  preview(rules: RuleGroup): Promise<SegmentPreview> {
    return apiClient.post<SegmentPreview>(`${BASE}/preview`, { rules });
  },

  async getContacts(
    id: string,
    filters: { page?: number; limit?: number } = {}
  ): Promise<any[]> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    const qs = params.toString();
    const records = await apiClient.get<any[]>(`${BASE}/${id}/contacts${qs ? `?${qs}` : ''}`);
    return Array.isArray(records) ? records : [];
  },

  refresh(id: string): Promise<Segment> {
    return apiClient.post<Segment>(`${BASE}/${id}/refresh`, {});
  },
};
