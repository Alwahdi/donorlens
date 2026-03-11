import { z } from 'zod';

// =============================================================================
// Request Schemas
// =============================================================================

export const createDonationSchema = z.object({
  donorName: z.string().min(1, 'Donor name is required').max(255),
  amount: z.coerce.number().positive().max(99_999_999, 'Amount cannot exceed $99,999,999'),
  date: z.string(), // ISO date string
  paymentMethod: z.enum([
    'card',
    'bank',
    'cash',
    'check',
    'zelle',
    'venmo',
    'paypal',
    'ach',
    'stripe_card',
    'stripe_ach',
  ]),
  campaign: z.string().optional(),
  notes: z.string().optional(),
  isRecurring: z.boolean().optional(),
  recurringFrequency: z.enum(['monthly', 'quarterly', 'annually']).optional(),
});

export const updateDonationSchema = createDonationSchema.partial().extend({
  status: z.enum(['completed', 'pending', 'failed', 'refunded']).optional(),
});

export const donationFiltersSchema = z.object({
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  campaign: z.string().optional(),
  contactId: z.string().uuid().optional(),
  campaignId: z.string().uuid().optional(),
  minAmount: z.number().optional(),
  maxAmount: z.number().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  isRecurring: z.boolean().optional(),
  status: z.enum(['completed', 'pending', 'failed', 'refunded']).optional(),
});

// =============================================================================
// Type Inference
// =============================================================================

export type CreateDonationDto = z.infer<typeof createDonationSchema>;
export type UpdateDonationDto = z.infer<typeof updateDonationSchema>;
export type DonationFiltersDto = z.infer<typeof donationFiltersSchema>;
