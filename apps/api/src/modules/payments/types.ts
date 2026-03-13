export type PaymentReferenceType = 'donation' | 'ticket' | 'subscription';
export type RecurringFrequency = 'monthly' | 'quarterly' | 'annually';
export type PaymentStatus =
  | 'pending'
  | 'processing'
  | 'succeeded'
  | 'failed'
  | 'refunded'
  | 'partially_refunded'
  | 'disputed';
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
  refundedAt: Date | null;
  refundAmountCents: number | null;
  stripeRefundId: string | null;
  metadata: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface StripeAccount {
  id: string;
  organizationId: string;
  stripeAccountId: string;
  accessMode: string;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  onboardingComplete: boolean;
  detailsSubmitted: boolean;
  metadata: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface Subscription {
  id: string;
  organizationId: string;
  stripeSubscriptionId: string | null;
  stripeCustomerId: string;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  trialEndsAt: Date | null;
  cancelAtPeriodEnd: boolean;
  canceledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreatePaymentIntentInput {
  organizationId: string;
  referenceType: PaymentReferenceType;
  referenceId: string;
  amountCents: number;
  currency?: string;
  donorEmail?: string;
  donorName?: string;
  metadata?: Record<string, string>;
}

export interface CreateDonationPaymentIntentInput {
  organizationId: string;
  donationId: string;
  amountCents: number;
  donorEmail?: string;
  donorName?: string;
  campaignId?: string;
  isRecurring?: boolean;
  recurringFrequency?: RecurringFrequency;
  paymentMethodTypes?: string[];
  coverFees?: boolean;
}

export interface CreateTicketPaymentIntentInput {
  organizationId: string;
  attendeeId: string;
  eventId: string;
  ticketId: string;
  amountCents: number;
  buyerEmail: string;
  buyerName: string;
}

export interface RefundInput {
  paymentRecordId: string;
  organizationId: string;
  amountCents?: number;
  reason?: 'duplicate' | 'fraudulent' | 'requested_by_customer';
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
  createdAt: Date;
  updatedAt: Date;
}

export const PLATFORM_FEE_PERCENT = 0.029; // 2.9% platform fee
