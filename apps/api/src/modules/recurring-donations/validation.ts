import { z } from 'zod';

export const recurringDonationFiltersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['active', 'past_due', 'paused', 'canceled', 'incomplete', 'unpaid']).optional(),
  frequency: z.enum(['monthly', 'quarterly', 'annually']).optional(),
  dunningStage: z.enum(['gentle_reminder', 'urgent', 'final_notice', 'canceled']).optional(),
  search: z.string().optional(),
});

export const pauseSubscriptionSchema = z.object({
  resumeAt: z.string().optional(),
});

export const cancelSubscriptionSchema = z.object({
  reason: z.string().max(500).optional(),
  immediate: z.boolean().optional().default(false),
});

export const portalUpdateAmountSchema = z.object({
  amountCents: z.coerce.number().int().positive().max(9999999),
});

export const portalCancelSchema = z.object({
  reason: z.string().max(500).optional(),
});

export const createRecurringDonationSchema = z.object({
  contactId: z.string().uuid(),
  campaignId: z.string().uuid().optional(),
  amountCents: z.coerce.number().int().positive().max(9999999),
  frequency: z.enum(['monthly', 'quarterly', 'annually']),
  donorEmail: z.string().email().optional(),
  donorName: z.string().max(255).optional(),
});

export const sendSetupEmailSchema = z.object({
  donorEmail: z.string().email(),
  donorName: z.string().max(255).optional(),
});

export type RecurringDonationFiltersDto = z.infer<typeof recurringDonationFiltersSchema>;
export type PauseSubscriptionDto = z.infer<typeof pauseSubscriptionSchema>;
export type CancelSubscriptionDto = z.infer<typeof cancelSubscriptionSchema>;
