import { useQuery } from '@tanstack/react-query';
import { auditApi } from '../api/audit';
import type { AuditLog, AuditLogFilters, ActivitySummary } from '../types/audit';

export const auditKeys = {
  all: ['audit-logs'] as const,
  list: (filters: AuditLogFilters) => [...auditKeys.all, 'list', filters] as const,
  summary: (startDate?: string, endDate?: string) =>
    [...auditKeys.all, 'summary', startDate, endDate] as const,
};

export function useAuditLogListQuery(filters: AuditLogFilters = {}) {
  return useQuery<{ data: AuditLog[]; meta: any }>({
    queryKey: auditKeys.list(filters),
    queryFn: () => auditApi.list(filters),
    staleTime: 30 * 1000,
  });
}

export function useActivitySummaryQuery(startDate?: string, endDate?: string) {
  return useQuery<ActivitySummary>({
    queryKey: auditKeys.summary(startDate, endDate),
    queryFn: () => auditApi.getSummary(startDate, endDate),
    staleTime: 60 * 1000,
  });
}
