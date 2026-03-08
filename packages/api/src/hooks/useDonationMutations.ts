import { useMutation, useQueryClient } from '@tanstack/react-query';
import { donationApi } from '../api/donations.js';
import { paymentApi } from '../api/payments.js';
import { donationKeys } from './useDonationQuery.js';
import type { CreateDonationInput, UpdateDonationInput } from '../types/donations.js';

export function useDonationMutations() {
  const queryClient = useQueryClient();

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: donationKeys.all });
    queryClient.invalidateQueries({ queryKey: ['campaigns'] });
    queryClient.invalidateQueries({ queryKey: ['donors'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
  }

  const create = useMutation({
    mutationFn: (data: CreateDonationInput) => donationApi.create(data),
    onSuccess: invalidate,
  });

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateDonationInput }) =>
      donationApi.update(id, data),
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: (id: string) => donationApi.delete(id),
    onSuccess: invalidate,
  });

  const cancelRecurring = useMutation({
    mutationFn: (subscriptionId: string) =>
      paymentApi.cancelRecurringDonation(subscriptionId),
    onSuccess: invalidate,
  });

  const resendReceipt = useMutation({
    mutationFn: (donationId: string) => donationApi.resendReceipt(donationId),
  });

  return { create, update, remove, cancelRecurring, resendReceipt };
}
