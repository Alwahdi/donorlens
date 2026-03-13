export type PaymentReferenceType = 'donation' | 'ticket' | 'subscription';
export type PaymentStatus =
  | 'pending'
  | 'processing'
  | 'succeeded'
  | 'failed'
  | 'refunded'
  | 'partially_refunded'
  | 'disputed';
export type RecurringFrequency = 'monthly' | 'quarterly' | 'annually';
export type SubscriptionPlan = 'free' | 'starter' | 'growth' | 'enterprise';
export type SubscriptionStatus = 'active' | 'past_due' | 'canceled' | 'trialing' | 'unpaid';

export interface PaymentRecord {
  id: string;
  organizationId: string;
  referenceType: PaymentReferenceType;
  referenceId: string | null;
  stripePaymentIntentId: string | null;
  stripeChargeId: string | null;
  stripeCustomerId: string | null;
  stripeAccountId: string | null;
  amountCents: number;
  currency: string;
  platformFeeCents: number | null;
  status: PaymentStatus;
  failureCode: string | null;
  failureMessage: string | null;
  refundedAt: string | null;
  refundAmountCents: number | null;
  stripeRefundId: string | null;
  metadata: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface StripeConnectAccount {
  id: string;
  organizationId: string;
  stripeAccountId: string;
  accessMode: string;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  onboardingComplete: boolean;
  detailsSubmitted: boolean;
  metadata: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface OrgSubscription {
  id: string;
  organizationId: string;
  stripeSubscriptionId: string | null;
  stripeCustomerId: string;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  trialEndsAt: string | null;
  cancelAtPeriodEnd: boolean;
  canceledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDonationIntentInput {
  donationId: string;
  amountCents: number;
  donorEmail?: string;
  donorName?: string;
  campaignId?: string;
  isRecurring?: boolean;
  recurringFrequency?: RecurringFrequency;
  paymentMethodTypes?: string[];
}

export interface CreateTicketIntentInput {
  attendeeId: string;
  eventId: string;
  ticketId: string;
  amountCents: number;
  buyerEmail: string;
  buyerName: string;
}

export interface PaymentIntentResult {
  clientSecret: string;
  paymentRecordId: string;
  stripeAccountId: string;
}

export interface SavedPaymentMethod {
  id: string;
  organizationId: string;
  contactId: string;
  stripeCustomerId: string;
  stripePaymentMethodId: string;
  stripeAccountId: string;
  type: string;
  brand: string | null;
  last4: string | null;
  expMonth: number | null;
  expYear: number | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SetupIntentResult {
  clientSecret: string;
  stripeCustomerId: string;
  stripeAccountId: string;
}
