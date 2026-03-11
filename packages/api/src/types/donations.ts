export type DonationStatus = 'completed' | 'pending' | 'failed' | 'refunded';

export type PaymentMethod =
  | 'card'
  | 'bank'
  | 'cash'
  | 'check'
  | 'zelle'
  | 'venmo'
  | 'paypal'
  | 'ach'
  | 'stripe_card'
  | 'stripe_ach';

import type { RecurringFrequency } from './payments.js';

export interface Donation {
  id: string;
  organizationId: string;
  contactId: string | null;
  campaignId: string | null;
  amount: number;
  currency: string;
  date: string;
  status: DonationStatus;
  paymentMethod: PaymentMethod;
  receiptNumber: string | null;
  donorName: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  campaignName: string | null;
  notes: string | null;
  isRecurring: boolean;
  recurringFrequency: RecurringFrequency | null;
  stripeSubscriptionId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDonationInput {
  donorName: string;
  amount: number;
  date: string;
  paymentMethod: PaymentMethod;
  campaign?: string;
  notes?: string;
  isRecurring?: boolean;
  recurringFrequency?: RecurringFrequency;
}

export interface UpdateDonationInput {
  donorName?: string;
  amount?: number;
  date?: string;
  paymentMethod?: PaymentMethod;
  campaign?: string;
  notes?: string;
  isRecurring?: boolean;
  recurringFrequency?: RecurringFrequency;
  status?: DonationStatus;
}

export interface DonationListFilters {
  page?: number;
  limit?: number;
  search?: string;
  contactId?: string;
  campaignId?: string;
  isRecurring?: boolean;
  status?: DonationStatus;
  from?: string;
  to?: string;
}
