import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { paymentApi } from '../api/payments';
import type {
  CreateDonationIntentInput,
  CreateTicketIntentInput,
  SavedPaymentMethod,
} from '../types/payments';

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

  const createSetupIntent = useMutation({
    mutationFn: (data: { contactId: string; contactEmail: string; contactName?: string }) =>
      paymentApi.createSetupIntent(data),
  });

  const savePaymentMethod = useMutation({
    mutationFn: (data: { contactId: string; stripePaymentMethodId: string }) =>
      paymentApi.savePaymentMethod(data),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['saved-payment-methods', variables.contactId] });
    },
  });

  const deleteSavedPaymentMethod = useMutation({
    mutationFn: (id: string) => paymentApi.deleteSavedPaymentMethod(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['saved-payment-methods'] });
    },
  });

  const setDefaultPaymentMethod = useMutation({
    mutationFn: ({ id, contactId }: { id: string; contactId: string }) =>
      paymentApi.setDefaultPaymentMethod(id, contactId),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['saved-payment-methods', variables.contactId] });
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
    createSetupIntent,
    savePaymentMethod,
    deleteSavedPaymentMethod,
    setDefaultPaymentMethod,
  };
}

export function useSavedPaymentMethodsQuery(contactId: string | undefined) {
  return useQuery<SavedPaymentMethod[]>({
    queryKey: ['saved-payment-methods', contactId],
    queryFn: () => paymentApi.listSavedPaymentMethods(contactId!),
    enabled: !!contactId,
    staleTime: 60_000,
  });
}
