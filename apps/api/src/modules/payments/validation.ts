import { z } from 'zod';

export const createDonationPaymentIntentSchema = z.object({
  donationId: z.string().uuid(),
  amountCents: z
    .number()
    .int()
    .min(50, 'Minimum charge is $0.50')
    .max(99_999_999_99, 'Amount cannot exceed $99,999,999.99'),
  donorEmail: z.string().email().optional(),
  donorName: z.string().max(255).optional(),
  campaignId: z.string().uuid().optional(),
  isRecurring: z.boolean().optional(),
  recurringFrequency: z.enum(['monthly', 'quarterly', 'annually']).optional(),
  paymentMethodTypes: z.array(z.enum(['card', 'us_bank_account'])).optional(),
  coverFees: z.boolean().optional(),
});

export const createTicketPaymentIntentSchema = z.object({
  attendeeId: z.string().uuid(),
  eventId: z.string().uuid(),
  ticketId: z.string().uuid(),
  amountCents: z.number().int().min(0).max(99_999_999_99, 'Amount cannot exceed $99,999,999.99'),
  buyerEmail: z.string().email(),
  buyerName: z.string().min(1, 'Buyer name is required').max(255),
});

export const refundSchema = z.object({
  paymentRecordId: z.string().uuid(),
  amountCents: z
    .number()
    .int()
    .positive()
    .max(99_999_999_99, 'Amount cannot exceed $99,999,999.99')
    .optional(),
  reason: z.enum(['duplicate', 'fraudulent', 'requested_by_customer']).optional(),
});

export const connectOnboardingSchema = z.object({
  returnUrl: z.string().url(),
  refreshUrl: z.string().url(),
});

export const subscriptionSchema = z.object({
  plan: z.enum(['starter', 'growth', 'enterprise']),
  successUrl: z.string().url(),
  cancelUrl: z.string().url(),
});

export const publicDonationIntentSchema = z.object({
  amountCents: z
    .number()
    .int()
    .min(50, 'Minimum charge is $0.50')
    .max(99_999_999_99, 'Amount cannot exceed $99,999,999.99'),
  donorEmail: z
    .string()
    .min(1, 'Email is required so we can send your receipt')
    .email('Please enter a valid email address'),
  donorName: z.string().max(255).optional(),
  coverFees: z.boolean().optional(),
});

export const publicTicketIntentSchema = z.object({
  ticketId: z.string().uuid(),
  quantity: z.literal(1),
  buyerFirstName: z.string().min(1).max(100),
  buyerLastName: z.string().min(1).max(100),
  buyerEmail: z.string().email(),
  buyerPhone: z.string().max(30).optional(),
});

export const createSetupIntentSchema = z.object({
  contactId: z.string().uuid(),
  contactEmail: z.string().email(),
  contactName: z.string().max(255).optional(),
});

export const savePaymentMethodSchema = z.object({
  contactId: z.string().uuid(),
  stripePaymentMethodId: z.string().min(1),
});

export const setDefaultPaymentMethodSchema = z.object({
  contactId: z.string().uuid(),
});

export const billingPortalSchema = z.object({
  returnUrl: z.string().url(),
});
