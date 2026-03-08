import { useMutation, useQueryClient } from '@tanstack/react-query';
import { recurringDonationApi } from '../api/recurring-donations.js';
import { recurringDonationKeys } from './useRecurringDonationQuery.js';

export function useRecurringDonationMutations() {
  const queryClient = useQueryClient();

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: recurringDonationKeys.all });
    queryClient.invalidateQueries({ queryKey: ['donations'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
  }

  const retryPayment = useMutation({
    mutationFn: (id: string) => recurringDonationApi.retryPayment(id),
    onSuccess: invalidate,
  });

  const pause = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      recurringDonationApi.pause(id, reason),
    onSuccess: invalidate,
  });

  const resume = useMutation({
    mutationFn: (id: string) => recurringDonationApi.resume(id),
    onSuccess: invalidate,
  });

  const cancel = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      recurringDonationApi.cancel(id, reason),
    onSuccess: invalidate,
  });

  const generatePortalLink = useMutation({
    mutationFn: (id: string) => recurringDonationApi.generatePortalLink(id),
  });

  return { retryPayment, pause, resume, cancel, generatePortalLink };
}
