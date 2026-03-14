import { useQuery } from '@tanstack/react-query';
import { offlinePaymentApi } from '../api/offline-payments';

export function usePendingReportsQuery(params?: {
  page?: number;
  limit?: number;
  status?: string;
}) {
  return useQuery({
    queryKey: ['pending-reports', params],
    queryFn: () => offlinePaymentApi.listPendingReports(params),
    staleTime: 30_000,
  });
}

export function usePendingReportCountQuery() {
  return useQuery({
    queryKey: ['pending-report-count'],
    queryFn: () => offlinePaymentApi.getPendingCount(),
    staleTime: 30_000,
  });
}

export function usePendingReportQuery(id: string) {
  return useQuery({
    queryKey: ['pending-report', id],
    queryFn: () => offlinePaymentApi.getReport(id),
    enabled: !!id,
    staleTime: 60_000,
  });
}

export function useOrgPaymentMethodsQuery() {
  return useQuery({
    queryKey: ['org-payment-methods'],
    queryFn: () => offlinePaymentApi.getPaymentMethods(),
    staleTime: 60_000,
  });
}

export function usePublicPaymentMethodsQuery(orgSlug: string, slug: string) {
  return useQuery({
    queryKey: ['public-payment-methods', orgSlug, slug],
    queryFn: () => offlinePaymentApi.getPublicPaymentMethods(orgSlug, slug),
    enabled: !!orgSlug && !!slug,
    staleTime: 60_000,
  });
}
