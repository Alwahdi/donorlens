import { apiClient } from '../client.js';

export interface ActivityEntry {
  id: string;
  action: 'create' | 'update' | 'delete' | 'read';
  resourceType: string;
  resourceId?: string;
  userId?: string;
  userName: string;
  changes?: { before?: Record<string, unknown>; after?: Record<string, unknown> };
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface ActivityFilters {
  resourceType?: string;
  resourceId?: string;
  action?: string;
  limit?: number;
  offset?: number;
}

export const activityApi = {
  async list(filters: ActivityFilters = {}): Promise<ActivityEntry[]> {
    const params = new URLSearchParams();
    if (filters.resourceType) params.set('resourceType', filters.resourceType);
    if (filters.resourceId) params.set('resourceId', filters.resourceId);
    if (filters.action) params.set('action', filters.action);
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.offset) params.set('offset', String(filters.offset));
    const qs = params.toString();
    return apiClient.get<ActivityEntry[]>(`/api/activity${qs ? `?${qs}` : ''}`);
  },
};
