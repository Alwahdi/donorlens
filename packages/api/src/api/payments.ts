import { apiClient, API_BASE_URL } from '../client';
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
    slug: string,
    data: { amountCents: number; donorEmail?: string; donorName?: string; coverFees?: boolean }
  ): Promise<PaymentIntentResult> =>
    apiClient.post(`/public/campaigns/${slug}/donate-intent`, data),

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

  // PDF receipt download — creates a temporary blob URL, triggers download, then revokes
  downloadReceipt: async (donationId: string): Promise<string> => {
    const response = await fetch(`${API_BASE_URL}/api/donations/${donationId}/receipt.pdf`, {
      credentials: 'include',
    });
    if (!response.ok) throw new Error('Failed to download receipt');
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    // Schedule revocation to prevent memory leak; give browser time to start download
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return url;
  },
};
