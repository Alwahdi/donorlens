import { apiClient } from '../client';
import type {
  PaymentRecord,
  StripeConnectAccount,
  OrgSubscription,
  CreateDonationIntentInput,
  CreateTicketIntentInput,
  PaymentIntentResult,
  SavedPaymentMethod,
  SetupIntentResult,
} from '../types/payments';

export const paymentApi = {
  // Stripe Connect
  getConnectStatus: (): Promise<StripeConnectAccount | null> =>
    apiClient.get('/api/payments/connect/status'),

  startConnectOnboarding: (returnUrl: string, refreshUrl: string): Promise<{ url: string }> =>
    apiClient.post('/api/payments/connect/onboard', { returnUrl, refreshUrl }),

  // Payment Intents
  createDonationIntent: (data: CreateDonationIntentInput): Promise<PaymentIntentResult> =>
    apiClient.post('/api/payments/donation-intent', data),

  createPublicDonationIntent: (
    orgSlug: string,
    slug: string,
    data: { amountCents: number; donorEmail?: string; donorName?: string; coverFees?: boolean }
  ): Promise<PaymentIntentResult> =>
    apiClient.post(`/public/campaigns/${orgSlug}/${slug}/donate-intent`, data),

  createTicketIntent: (data: CreateTicketIntentInput): Promise<PaymentIntentResult> =>
    apiClient.post('/api/payments/ticket-intent', data),

  // Refunds
  refundPayment: (data: {
    paymentRecordId: string;
    amountCents?: number;
    reason?: 'duplicate' | 'fraudulent' | 'requested_by_customer';
  }): Promise<PaymentRecord> => apiClient.post('/api/payments/refund', data),

  // Payment History
  listPayments: (params?: { page?: number; limit?: number }): Promise<PaymentRecord[]> =>
    apiClient.get(`/api/payments?page=${params?.page ?? 1}&limit=${params?.limit ?? 20}`),

  getPayment: (id: string): Promise<PaymentRecord> => apiClient.get(`/api/payments/${id}`),

  // Billing / Subscription
  getSubscription: (): Promise<OrgSubscription> => apiClient.get('/api/billing/subscription'),

  startSubscriptionCheckout: (data: {
    plan: 'starter' | 'growth' | 'enterprise';
    successUrl: string;
    cancelUrl: string;
  }): Promise<{ url: string }> => apiClient.post('/api/billing/checkout', data),

  openBillingPortal: (returnUrl: string): Promise<{ url: string }> =>
    apiClient.post('/api/billing/portal', { returnUrl }),

  // Recurring donations
  cancelRecurringDonation: (subscriptionId: string): Promise<void> =>
    apiClient.delete(`/api/payments/recurring/${subscriptionId}`),

  // Saved Payment Methods
  createSetupIntent: (data: {
    contactId: string;
    contactEmail: string;
    contactName?: string;
  }): Promise<SetupIntentResult> => apiClient.post('/api/payment-methods/setup-intent', data),

  savePaymentMethod: (data: {
    contactId: string;
    stripePaymentMethodId: string;
  }): Promise<SavedPaymentMethod> => apiClient.post('/api/payment-methods', data),

  listSavedPaymentMethods: (contactId: string): Promise<SavedPaymentMethod[]> =>
    apiClient.get(`/api/payment-methods/${contactId}`),

  deleteSavedPaymentMethod: (id: string): Promise<void> =>
    apiClient.delete(`/api/payment-methods/${id}`),

  setDefaultPaymentMethod: (id: string, contactId: string): Promise<void> =>
    apiClient.patch(`/api/payment-methods/${id}/set-default`, { contactId }),

  downloadReceipt: async (donationId: string): Promise<string> => {
    const blob = await apiClient.getBlob(`/api/donations/${donationId}/receipt.pdf`);
    const url = URL.createObjectURL(blob);
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return url;
  },
};
