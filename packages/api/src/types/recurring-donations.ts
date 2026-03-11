import type { RecurringFrequency } from './payments.js';

export type { RecurringFrequency };
export type RecurringDonationStatus =
  | 'active'
  | 'past_due'
  | 'paused'
  | 'canceled'
  | 'incomplete'
  | 'unpaid';
export type DunningStage = 'gentle_reminder' | 'urgent' | 'final_notice' | 'canceled';
export type DunningEventType =
  | 'payment_failed'
  | 'gentle_reminder_sent'
  | 'urgent_notice_sent'
  | 'final_notice_sent'
  | 'subscription_canceled'
  | 'payment_recovered'
  | 'manual_retry';

export interface RecurringDonation {
  id: string;
  organizationId: string;
  contactId: string | null;
  campaignId: string | null;
  stripeSubscriptionId: string;
  amountCents: number;
  currency: string;
  frequency: RecurringFrequency;
  status: RecurringDonationStatus;
  nextBillingDate: string | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  retryCount: number;
  lastFailureAt: string | null;
  lastFailureCode: string | null;
  lastFailureMessage: string | null;
  dunningStage: DunningStage | null;
  dunningStartedAt: string | null;
  pausedAt: string | null;
  resumeAt: string | null;
  cancelAtPeriodEnd: boolean;
  canceledAt: string | null;
  cancellationReason: string | null;
  donorEmail: string | null;
  donorName: string | null;
  totalCollectedCents: number;
  totalPayments: number;
  createdAt: string;
  updatedAt: string;
  // Joined fields
  firstName?: string;
  lastName?: string;
  email?: string;
  campaignName?: string;
  // Detail view
  dunningEvents?: DunningEvent[];
}

export interface DunningEvent {
  id: string;
  recurringSubscriptionId: string;
  organizationId: string;
  eventType: DunningEventType;
  metadata: Record<string, any>;
  createdAt: string;
}

export interface RecurringDonationFilters {
  page?: number;
  limit?: number;
  status?: RecurringDonationStatus;
  frequency?: RecurringFrequency;
  dunningStage?: DunningStage;
  search?: string;
}

export interface RecurringDonationMetrics {
  activeCount: number;
  mrr: number;
  pastDueCount: number;
  pastDueAmount: number;
  pausedCount: number;
  canceledCount: number;
  monthlyChurnRate: number;
}

export interface CreateRecurringDonationInput {
  contactId: string;
  campaignId?: string;
  amountCents: number;
  frequency: RecurringFrequency;
  donorEmail?: string;
  donorName?: string;
}

export interface CreateRecurringDonationResult {
  subscription: RecurringDonation;
  clientSecret: string;
  stripeAccountId: string;
}

export interface SendSetupEmailInput {
  donorEmail: string;
  donorName?: string;
}

export interface PortalSubscription {
  id: string;
  amountCents: number;
  currency: string;
  frequency: string;
  status: string;
  nextBillingDate: string | null;
  donorName: string | null;
  donorEmail: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
}
