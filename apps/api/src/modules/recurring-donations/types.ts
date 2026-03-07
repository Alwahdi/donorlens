export type RecurringDonationStatus = 'active' | 'past_due' | 'paused' | 'canceled' | 'incomplete' | 'unpaid';
export type RecurringFrequency = 'monthly' | 'quarterly' | 'annually';
export type DunningStage = 'gentle_reminder' | 'urgent' | 'final_notice' | 'canceled';
export type DunningEventType = 'payment_failed' | 'gentle_reminder_sent' | 'urgent_notice_sent' | 'final_notice_sent' | 'subscription_canceled' | 'payment_recovered' | 'manual_retry';

export interface RecurringDonationSubscription {
  id: string;
  organizationId: string;
  contactId: string | null;
  campaignId: string | null;
  stripeSubscriptionId: string;
  stripeCustomerId: string;
  stripeAccountId: string;
  stripePriceId: string | null;
  amountCents: number;
  currency: string;
  frequency: RecurringFrequency;
  status: RecurringDonationStatus;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  nextBillingDate: Date | null;
  retryCount: number;
  lastFailureAt: Date | null;
  lastFailureCode: string | null;
  lastFailureMessage: string | null;
  dunningStage: DunningStage | null;
  dunningStartedAt: Date | null;
  pausedAt: Date | null;
  resumeAt: Date | null;
  cancelAtPeriodEnd: boolean;
  canceledAt: Date | null;
  cancellationReason: string | null;
  donorEmail: string | null;
  donorName: string | null;
  totalCollectedCents: number;
  totalPayments: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface DunningEvent {
  id: string;
  recurringSubscriptionId: string;
  organizationId: string;
  eventType: DunningEventType;
  metadata: Record<string, any>;
  createdAt: Date;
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
