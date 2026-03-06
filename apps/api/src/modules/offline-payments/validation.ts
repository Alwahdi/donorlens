import { z } from 'zod';

const paymentMethodTypeEnum = z.enum([
  'stripe_card', 'stripe_ach', 'zelle', 'venmo', 'paypal', 'cash', 'check',
]);

const offlineMethodEnum = z.enum(['zelle', 'venmo', 'paypal', 'cash', 'check']);

export const manualDonationSchema = z.object({
  donorName: z.string().min(1, 'Donor name is required').max(255),
  donorEmail: z.string().email().optional(),
  contactId: z.string().uuid().optional(),
  amount: z.coerce.number().positive().max(99_999_999),
  date: z.string().min(1, 'Date is required'),
  paymentMethod: paymentMethodTypeEnum,
  transactionRef: z.string().max(255).optional(),
  checkNumber: z.string().max(100).optional(),
  campaignId: z.string().uuid().optional(),
  notes: z.string().max(2000).optional(),
});

export const reviewReportSchema = z.object({
  action: z.enum(['confirm', 'reject']),
  notes: z.string().max(2000).optional(),
});

export const paymentMethodConfigSchema = z.object({
  method: paymentMethodTypeEnum,
  enabled: z.boolean(),
  displayName: z.string().max(100).optional(),
  instructions: z.string().max(2000).optional(),
  accountIdentifier: z.string().max(255).optional(),
  checkPayableTo: z.string().max(255).optional(),
  checkMailAddress: z.string().max(500).optional(),
  sortOrder: z.number().int().min(0).max(100).optional(),
});

export const upsertPaymentMethodConfigsSchema = z.object({
  configs: z.array(paymentMethodConfigSchema).min(1).max(7),
});

export const offlineSelfReportSchema = z.object({
  donorName: z.string().min(1).max(255),
  donorEmail: z.string().email().optional(),
  donorPhone: z.string().max(30).optional(),
  paymentMethod: offlineMethodEnum,
  amountCents: z.number().int().positive().max(99_999_999_99),
  transactionRef: z.string().max(255).optional(),
  paidAt: z.string().optional(),
  notes: z.string().max(2000).optional(),
});

export const pendingReportFiltersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['pending', 'confirmed', 'rejected']).optional(),
});

export type ManualDonationDto = z.infer<typeof manualDonationSchema>;
export type ReviewReportDto = z.infer<typeof reviewReportSchema>;
export type PaymentMethodConfigDto = z.infer<typeof paymentMethodConfigSchema>;
export type OfflineSelfReportDto = z.infer<typeof offlineSelfReportSchema>;
export type PendingReportFiltersDto = z.infer<typeof pendingReportFiltersSchema>;
