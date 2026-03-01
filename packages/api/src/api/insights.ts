import { apiClient, API_BASE_URL } from '../client';
import type { Insight, InsightListFilters } from '../types/insights';

const BASE = '/api/insights';

function buildQueryString(filters: InsightListFilters): string {
  const params = new URLSearchParams();
  if (filters.page) params.set('page', String(filters.page));
  if (filters.limit) params.set('limit', String(filters.limit));
  if (filters.type) params.set('type', filters.type);
  if (filters.severity) params.set('severity', filters.severity);
  if (filters.isRead !== undefined) params.set('isRead', String(filters.isRead));
  if (filters.isDismissed !== undefined) params.set('isDismissed', String(filters.isDismissed));
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export const insightApi = {
  async list(filters: InsightListFilters = {}): Promise<Insight[]> {
    const qs = buildQueryString(filters);
    const result = await apiClient.get<Insight[]>(`${BASE}${qs}`);
    return Array.isArray(result) ? result : [];
  },

  async unreadCount(): Promise<number> {
    const qs = buildQueryString({ isRead: false, isDismissed: false, limit: 1 });
    const response = await fetch(`${API_BASE_URL}${BASE}${qs}`, {
      credentials: 'include',
    });
    if (!response.ok) return 0;
    const json = await response.json();
    return json?.meta?.total ?? 0;
  },

  async markRead(id: string): Promise<Insight> {
    return apiClient.patch<Insight>(`${BASE}/${id}/read`, {});
  },

  async dismiss(id: string): Promise<Insight> {
    return apiClient.patch<Insight>(`${BASE}/${id}/dismiss`, {});
  },

  async generate(): Promise<{ generated: number }> {
    return apiClient.post<{ generated: number }>(`${BASE}/generate`);
  },
};
