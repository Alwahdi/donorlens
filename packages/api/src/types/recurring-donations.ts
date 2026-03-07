export type RecurringDonationStatus = 'active' | 'paused' | 'canceled' | 'past_due' | 'failed';
export type DunningStage = 'none' | 'reminder_1' | 'reminder_2' | 'final_notice' | 'canceled';
export type RecurringFrequency = 'monthly' | 'quarterly' | 'annual';

export interface RecurringDonation {
  id: string;
  organizationId: string;
  contactId: string;
  donationId: string | null;
  stripeSubscriptionId: string | null;
  amountCents: number;
  currency: string;
  frequency: RecurringFrequency;
  status: RecurringDonationStatus;
  nextPaymentDate: string | null;
  lastPaymentDate: string | null;
  retryCount: number;
  dunningStage: DunningStage;
  pausedAt: string | null;
  canceledAt: string | null;
  cancelReason: string | null;
  createdAt: string;
  updatedAt: string;
  // Joined fields
  firstName?: string;
  lastName?: string;
  email?: string;
}

export interface RecurringDonationFilters {
  page?: number;
  limit?: number;
  status?: RecurringDonationStatus;
  contactId?: string;
  search?: string;
}

export interface RecurringDonationMetrics {
  totalActive: number;
  totalMrr: number;
  totalPastDue: number;
  totalCanceled: number;
  avgDonationAmount: number;
  churnRate: number;
}

export interface PortalSubscription {
  id: string;
  amount: number;
  currency: string;
  frequency: string;
  status: string;
  nextPaymentDate: string | null;
  orgName: string;
}
