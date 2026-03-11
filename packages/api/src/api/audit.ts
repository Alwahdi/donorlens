import { apiClient } from '../client';
import type { AuditLog, AuditLogRecord, AuditLogFilters, ActivitySummary } from '../types/audit';
import { mapAuditLog } from '../types/audit';

const BASE = '/api/audit-logs';

export const auditApi = {
  async list(filters: AuditLogFilters = {}): Promise<{ data: AuditLog[]; meta: any }> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.userId) params.set('userId', filters.userId);
    if (filters.resourceType) params.set('resourceType', filters.resourceType);
    if (filters.action) params.set('action', filters.action);
    if (filters.startDate) params.set('startDate', filters.startDate);
    if (filters.endDate) params.set('endDate', filters.endDate);
    const qs = params.toString();
    const result = await apiClient.get<any>(`${BASE}${qs ? `?${qs}` : ''}`);
    return {
      data: Array.isArray(result.data) ? result.data.map(mapAuditLog) : [],
      meta: result.meta ?? {},
    };
  },

  async getSummary(startDate?: string, endDate?: string): Promise<ActivitySummary> {
    const params = new URLSearchParams();
    if (startDate) params.set('startDate', startDate);
    if (endDate) params.set('endDate', endDate);
    const qs = params.toString();
    return apiClient.get<ActivitySummary>(`${BASE}/summary${qs ? `?${qs}` : ''}`);
  },

  getExportUrl(filters: AuditLogFilters = {}): string {
    const params = new URLSearchParams();
    if (filters.userId) params.set('userId', filters.userId);
    if (filters.resourceType) params.set('resourceType', filters.resourceType);
    if (filters.action) params.set('action', filters.action);
    if (filters.startDate) params.set('startDate', filters.startDate);
    if (filters.endDate) params.set('endDate', filters.endDate);
    const qs = params.toString();
    return `${BASE}/export${qs ? `?${qs}` : ''}`;
  },
};
