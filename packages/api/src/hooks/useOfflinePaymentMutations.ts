import { useMutation, useQueryClient } from '@tanstack/react-query';
import { offlinePaymentApi } from '../api/offline-payments';
import type { ManualDonationInput, OfflineSelfReportInput } from '../types/offline-payments';

export function useOfflinePaymentMutations() {
  const queryClient = useQueryClient();

  const recordManualDonation = useMutation({
    mutationFn: (data: ManualDonationInput) => offlinePaymentApi.recordManualDonation(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['donations'] });
    },
  });

  const reviewReport = useMutation({
    mutationFn: ({ id, ...data }: { id: string; action: 'confirm' | 'reject'; notes?: string }) =>
      offlinePaymentApi.reviewReport(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pending-reports'] });
      queryClient.invalidateQueries({ queryKey: ['pending-report-count'] });
      queryClient.invalidateQueries({ queryKey: ['donations'] });
    },
  });

  const upsertPaymentMethods = useMutation({
    mutationFn: offlinePaymentApi.upsertPaymentMethods,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['org-payment-methods'] });
    },
  });

  const submitOfflineReport = useMutation({
    mutationFn: ({
      orgSlug,
      slug,
      data,
    }: {
      orgSlug: string;
      slug: string;
      data: OfflineSelfReportInput;
    }) => offlinePaymentApi.submitOfflineReport(orgSlug, slug, data),
  });

  return {
    recordManualDonation,
    reviewReport,
    upsertPaymentMethods,
    submitOfflineReport,
  };
}
