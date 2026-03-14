import { apiClient } from '../client';
import type {
  OrgPaymentMethodConfig,
  OfflinePaymentReport,
  PublicPaymentMethod,
  ManualDonationInput,
  OfflineSelfReportInput,
} from '../types/offline-payments';

export const offlinePaymentApi = {
  // Staff: Record manual donation
  recordManualDonation: (data: ManualDonationInput): Promise<any> =>
    apiClient.post('/api/donations/manual', data),

  // Staff: List pending reports
  listPendingReports: (params?: {
    page?: number;
    limit?: number;
    status?: string;
  }): Promise<OfflinePaymentReport[]> => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.status) qs.set('status', params.status);
    return apiClient.get(`/api/donations/pending-review?${qs.toString()}`);
  },

  // Staff: Get pending count
  getPendingCount: (): Promise<{ count: number }> =>
    apiClient.get('/api/donations/pending-review/count'),

  // Staff: Get single report
  getReport: (id: string): Promise<OfflinePaymentReport> =>
    apiClient.get(`/api/donations/pending-review/${id}`),

  // Staff: Review report
  reviewReport: (
    id: string,
    data: { action: 'confirm' | 'reject'; notes?: string }
  ): Promise<OfflinePaymentReport> =>
    apiClient.patch(`/api/donations/pending-review/${id}/review`, data),

  // Org: Get payment method config
  getPaymentMethods: (): Promise<OrgPaymentMethodConfig[]> =>
    apiClient.get('/api/organizations/payment-methods'),

  // Org: Upsert payment method config
  upsertPaymentMethods: (
    configs: Array<{
      method: string;
      enabled: boolean;
      displayName?: string;
      instructions?: string;
      accountIdentifier?: string;
      checkPayableTo?: string;
      checkMailAddress?: string;
      sortOrder?: number;
    }>
  ): Promise<OrgPaymentMethodConfig[]> =>
    apiClient.put('/api/organizations/payment-methods', { configs }),

  // Public: Get enabled methods for campaign
  getPublicPaymentMethods: (orgSlug: string, slug: string): Promise<PublicPaymentMethod[]> =>
    apiClient.get(`/public/campaigns/${orgSlug}/${slug}/payment-methods`),

  // Public: Donor self-report
  submitOfflineReport: (
    orgSlug: string,
    slug: string,
    data: OfflineSelfReportInput
  ): Promise<OfflinePaymentReport> =>
    apiClient.post(`/public/campaigns/${orgSlug}/${slug}/offline-report`, data),
};
