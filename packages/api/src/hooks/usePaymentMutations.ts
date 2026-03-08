import { useMutation, useQueryClient } from '@tanstack/react-query';
import { paymentApi } from '../api/payments';
import type { CreateDonationIntentInput, CreateTicketIntentInput } from '../types/payments';

export function usePaymentMutations() {
  const queryClient = useQueryClient();

  const createDonationIntent = useMutation({
    mutationFn: (data: CreateDonationIntentInput) => paymentApi.createDonationIntent(data),
  });

  const createTicketIntent = useMutation({
    mutationFn: (data: CreateTicketIntentInput) => paymentApi.createTicketIntent(data),
  });

  const refund = useMutation({
    mutationFn: paymentApi.refundPayment,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['donations'] });
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
    },
  });

  const startConnectOnboarding = useMutation({
    mutationFn: ({ returnUrl, refreshUrl }: { returnUrl: string; refreshUrl: string }) =>
      paymentApi.startConnectOnboarding(returnUrl, refreshUrl),
    onSuccess: (data) => {
      window.location.href = data.url;
    },
  });

  const startSubscriptionCheckout = useMutation({
    mutationFn: paymentApi.startSubscriptionCheckout,
    onSuccess: (data) => {
      window.location.href = data.url;
    },
  });

  const openBillingPortal = useMutation({
    mutationFn: (returnUrl: string) => paymentApi.openBillingPortal(returnUrl),
    onSuccess: (data) => {
      window.location.href = data.url;
    },
  });

  const cancelRecurringDonation = useMutation({
    mutationFn: (subscriptionId: string) => paymentApi.cancelRecurringDonation(subscriptionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['donations'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
    },
  });

  return {
    createDonationIntent,
    createTicketIntent,
    refund,
    startConnectOnboarding,
    startSubscriptionCheckout,
    openBillingPortal,
    cancelRecurringDonation,
  };
}
