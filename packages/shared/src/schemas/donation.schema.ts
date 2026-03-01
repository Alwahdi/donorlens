import { z } from 'zod';

export const donationStatusSchema = z.enum(['pending', 'completed', 'failed', 'refunded']);

export const createDonationSchema = z.object({
  organization_id: z.string().uuid(),
  campaign_id: z.string().uuid().optional(),
  contact_id: z.string().uuid().optional(),
  amount: z.number().positive().max(1000000),
  currency: z.string().length(3).default('USD'),
  payment_method: z.string().optional(),
  note: z.string().max(500).optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const updateDonationSchema = z.object({
  amount: z.number().positive().max(1000000).optional(),
  status: donationStatusSchema.optional(),
  payment_method: z.string().optional(),
  transaction_id: z.string().optional(),
  receipt_number: z.string().optional(),
  note: z.string().max(500).optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const donationFiltersSchema = z.object({
  campaignId: z.string().uuid().optional(),
  contactId: z.string().uuid().optional(),
  status: donationStatusSchema.optional(),
  minAmount: z.number().positive().optional(),
  maxAmount: z.number().positive().optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  page: z.number().int().positive().default(1),
  limit: z.number().int().positive().max(100).default(20),
});

export type CreateDonationInput = z.infer<typeof createDonationSchema>;
export type UpdateDonationInput = z.infer<typeof updateDonationSchema>;
export type DonationFilters = z.infer<typeof donationFiltersSchema>;
