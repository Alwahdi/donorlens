import { useQuery } from '@tanstack/react-query';
import { paymentApi } from '../api/payments';

export function useConnectAccountQuery() {
  return useQuery({
    queryKey: ['stripe-connect-status'],
    queryFn: () => paymentApi.getConnectStatus(),
    staleTime: 60_000,
    retry: false,
  });
}

export function usePaymentListQuery(params?: { page?: number; limit?: number }) {
  return useQuery({
    queryKey: ['payments', params],
    queryFn: () => paymentApi.listPayments(params),
    staleTime: 30_000,
  });
}

export function usePaymentQuery(id: string) {
  return useQuery({
    queryKey: ['payment', id],
    queryFn: () => paymentApi.getPayment(id),
    enabled: !!id,
    staleTime: 60_000,
  });
}

export function useSubscriptionQuery() {
  return useQuery({
    queryKey: ['org-subscription'],
    queryFn: () => paymentApi.getSubscription(),
    staleTime: 60_000,
  });
}
