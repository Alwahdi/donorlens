import { z } from 'zod';

export const createPledgeSchema = z.object({
  contactId: z.string().uuid(),
  campaignId: z.string().uuid().optional(),
  totalAmount: z.coerce.number().positive().max(99_999_999),
  schedule: z.enum(['one_time', 'monthly', 'quarterly', 'annual']),
  startDate: z.string(),
  endDate: z.string().optional(),
  notes: z.string().max(2000).optional(),
  reminderDaysBefore: z.coerce.number().int().min(0).max(90).optional(),
});

export const updatePledgeSchema = z.object({
  totalAmount: z.coerce.number().positive().max(99_999_999).optional(),
  endDate: z.string().nullable().optional(),
  notes: z.string().max(2000).optional(),
  reminderDaysBefore: z.coerce.number().int().min(0).max(90).optional(),
  status: z.enum(['active', 'cancelled', 'written_off']).optional(),
});

export const recordPledgePaymentSchema = z.object({
  installmentId: z.string().uuid(),
  amount: z.coerce.number().positive(),
  donationId: z.string().uuid().optional(),
  date: z.string().optional(),
  notes: z.string().max(2000).optional(),
});

export const pledgeFiltersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  contactId: z.string().uuid().optional(),
  campaignId: z.string().uuid().optional(),
  status: z.enum(['active', 'fulfilled', 'overdue', 'cancelled', 'written_off']).optional(),
  schedule: z.enum(['one_time', 'monthly', 'quarterly', 'annual']).optional(),
});

export const portalRecordPaymentSchema = z.object({
  installmentId: z.string().uuid(),
  amount: z.coerce.number().positive(),
});

export const portalCreatePaymentIntentSchema = z.object({
  installmentId: z.string().uuid(),
});

export const portalConfirmPaymentSchema = z.object({
  installmentId: z.string().uuid(),
  stripePaymentIntentId: z.string().min(1),
});

export type CreatePledgeDto = z.infer<typeof createPledgeSchema>;
export type UpdatePledgeDto = z.infer<typeof updatePledgeSchema>;
export type RecordPledgePaymentDto = z.infer<typeof recordPledgePaymentSchema>;
export type PledgeFiltersDto = z.infer<typeof pledgeFiltersSchema>;
