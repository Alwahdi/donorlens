import { useMutation, useQueryClient } from '@tanstack/react-query';
import { taxReceiptApi } from '../api/tax-receipts.js';
import { taxReceiptKeys } from './useTaxReceiptQuery.js';
import type { UpdateReceiptSettingsInput } from '../types/tax-receipts.js';

export function useTaxReceiptMutations() {
  const queryClient = useQueryClient();

  const updateSettings = useMutation({
    mutationFn: (data: UpdateReceiptSettingsInput) => taxReceiptApi.updateSettings(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: taxReceiptKeys.settings() }),
  });

  const sendReceipt = useMutation({
    mutationFn: (donationId: string) => taxReceiptApi.sendReceipt(donationId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: taxReceiptKeys.all }),
  });

  const sendYearEndReceipt = useMutation({
    mutationFn: ({ year, contactId }: { year: number; contactId: string }) =>
      taxReceiptApi.sendYearEndReceipt(year, contactId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: taxReceiptKeys.all }),
  });

  const startBatch = useMutation({
    mutationFn: ({ year, contactIds }: { year: number; contactIds?: string[] }) =>
      taxReceiptApi.startBatchGeneration(year, contactIds),
  });

  return { updateSettings, sendReceipt, sendYearEndReceipt, startBatch };
}
