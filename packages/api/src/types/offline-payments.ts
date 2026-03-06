export type OfflinePaymentMethod = 'zelle' | 'venmo' | 'paypal' | 'cash' | 'check';
export type PaymentMethodType = 'stripe_card' | 'stripe_ach' | OfflinePaymentMethod;
export type ReviewStatus = 'pending' | 'confirmed' | 'rejected';

export interface OrgPaymentMethodConfig {
  id: string;
  organizationId: string;
  method: PaymentMethodType;
  enabled: boolean;
  displayName: string | null;
  instructions: string | null;
  accountIdentifier: string | null;
  checkPayableTo: string | null;
  checkMailAddress: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface OfflinePaymentReport {
  id: string;
  organizationId: string;
  campaignId: string | null;
  donorName: string;
  donorEmail: string | null;
  donorPhone: string | null;
  paymentMethod: OfflinePaymentMethod;
  amountCents: number;
  transactionRef: string | null;
  paidAt: string;
  notes: string | null;
  reviewStatus: ReviewStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNotes: string | null;
  donationId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublicPaymentMethod {
  method: PaymentMethodType;
  displayName: string | null;
  instructions: string | null;
  checkPayableTo: string | null;
  checkMailAddress: string | null;
}

export interface ManualDonationInput {
  donorName: string;
  donorEmail?: string;
  contactId?: string;
  amount: number;
  date: string;
  paymentMethod: PaymentMethodType;
  transactionRef?: string;
  checkNumber?: string;
  campaignId?: string;
  notes?: string;
}

export interface OfflineSelfReportInput {
  donorName: string;
  donorEmail?: string;
  donorPhone?: string;
  paymentMethod: OfflinePaymentMethod;
  amountCents: number;
  transactionRef?: string;
  paidAt?: string;
  notes?: string;
}
