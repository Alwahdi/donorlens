import { useQuery } from '@tanstack/react-query';
import { taxReceiptApi } from '../api/tax-receipts.js';
import type { ReceiptSettings, TaxReceiptLogEntry, ReceiptLogFilters, YearEndPreview, BatchStatus } from '../types/tax-receipts.js';

export const taxReceiptKeys = {
  all: ['tax-receipts'] as const,
  settings: () => [...taxReceiptKeys.all, 'settings'] as const,
  log: (filters: ReceiptLogFilters) => [...taxReceiptKeys.all, 'log', filters] as const,
  yearEndPreview: (year: number) => [...taxReceiptKeys.all, 'year-end', year] as const,
  batchStatus: (year: number, batchId: string) => [...taxReceiptKeys.all, 'batch', year, batchId] as const,
};

export function useReceiptSettingsQuery() {
  return useQuery<ReceiptSettings>({
    queryKey: taxReceiptKeys.settings(),
    queryFn: () => taxReceiptApi.getSettings(),
    staleTime: 300_000,
  });
}

export function useReceiptLogQuery(filters: ReceiptLogFilters = {}) {
  return useQuery<TaxReceiptLogEntry[]>({
    queryKey: taxReceiptKeys.log(filters),
    queryFn: () => taxReceiptApi.getLog(filters),
    staleTime: 60_000,
  });
}

export function useYearEndPreviewQuery(year: number) {
  return useQuery<YearEndPreview>({
    queryKey: taxReceiptKeys.yearEndPreview(year),
    queryFn: () => taxReceiptApi.getYearEndPreview(year),
    enabled: !!year,
    staleTime: 120_000,
  });
}

export function useBatchStatusQuery(year: number, batchId: string | undefined) {
  return useQuery<BatchStatus>({
    queryKey: taxReceiptKeys.batchStatus(year, batchId!),
    queryFn: () => taxReceiptApi.getBatchStatus(year, batchId!),
    enabled: !!batchId,
    refetchInterval: (query) => {
      const data = query.state.data;
      return data?.status === 'processing' ? 3000 : false;
    },
  });
}
