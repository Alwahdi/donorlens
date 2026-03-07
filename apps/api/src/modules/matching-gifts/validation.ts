import { z } from 'zod';

export const matchRequestFiltersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['pending', 'submitted', 'approved', 'received', 'denied', 'expired']).optional(),
  companyId: z.string().uuid().optional(),
  contactId: z.string().uuid().optional(),
  donationId: z.string().uuid().optional(),
  search: z.string().optional(),
});

export const createMatchRequestSchema = z.object({
  donationId: z.string().uuid(),
  companyId: z.string().uuid(),
  donorEmail: z.string().email().optional(),
});

export const updateMatchStatusSchema = z.object({
  status: z.enum(['submitted', 'approved', 'denied']),
  deniedReason: z.string().max(500).optional(),
  notes: z.string().max(2000).optional(),
});

export const recordMatchReceivedSchema = z.object({
  receivedAmount: z.coerce.number().positive(),
  notes: z.string().max(2000).optional(),
  date: z.string().optional(),
});

export const companySearchSchema = z.object({
  q: z.string().min(2).max(100),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const createCompanySchema = z.object({
  name: z.string().min(1).max(500),
  domain: z.string().max(255).optional(),
  matchRatio: z.coerce.number().positive().max(10).default(1),
  minAmount: z.coerce.number().min(0).optional(),
  maxAmount: z.coerce.number().positive().optional(),
  annualMax: z.coerce.number().positive().optional(),
  eligibilityNotes: z.string().max(2000).optional(),
  submissionUrl: z.string().url().optional(),
  verificationRequired: z.boolean().optional().default(false),
});

export const updateCompanySchema = createCompanySchema.partial().extend({
  isActive: z.boolean().optional(),
});

export type MatchRequestFiltersDto = z.infer<typeof matchRequestFiltersSchema>;
export type CreateMatchRequestDto = z.infer<typeof createMatchRequestSchema>;
export type UpdateMatchStatusDto = z.infer<typeof updateMatchStatusSchema>;
export type RecordMatchReceivedDto = z.infer<typeof recordMatchReceivedSchema>;
export type CreateCompanyDto = z.infer<typeof createCompanySchema>;
export type UpdateCompanyDto = z.infer<typeof updateCompanySchema>;
