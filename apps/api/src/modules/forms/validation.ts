import { z } from 'zod';

const formFieldSchema = z.object({
  id: z.string(),
  type: z.enum(['text', 'email', 'phone', 'number', 'select', 'textarea', 'checkbox', 'date']),
  label: z.string().min(1).max(255),
  required: z.boolean(),
  placeholder: z.string().max(255).optional(),
  options: z.array(z.string()).optional(),
  defaultValue: z.string().optional(),
});

const formSettingsSchema = z.object({
  presetAmounts: z.array(z.number().positive()).optional(),
  allowCustomAmount: z.boolean().optional(),
  minAmount: z.number().positive().optional(),
  maxAmount: z.number().positive().optional(),
  allowRecurring: z.boolean().optional(),
  recurringDefault: z.boolean().optional(),
  defaultFrequency: z.enum(['monthly', 'quarterly', 'annually']).optional(),
  thankYouMessage: z.string().max(1000).optional(),
  thankYouRedirectUrl: z.string().url().nullable().optional(),
  confirmationEmail: z.boolean().optional(),
  collectPhone: z.boolean().optional(),
  collectAddress: z.boolean().optional(),
  coverFeesOption: z.boolean().optional(),
  coverFeesDefault: z.boolean().optional(),
});

const formBrandingSchema = z.object({
  primaryColor: z.string().max(20).optional(),
  logoUrl: z.string().url().optional(),
  headerImageUrl: z.string().url().optional(),
  buttonText: z.string().max(100).optional(),
  headerStyle: z.string().max(50).optional(),
});

export const createFormSchema = z.object({
  name: z.string().min(1).max(255),
  type: z.enum(['donation', 'event_registration', 'contact']),
  description: z.string().max(2000).optional(),
  fields: z.array(formFieldSchema).optional().default([]),
  settings: formSettingsSchema.optional().default({}),
  branding: formBrandingSchema.optional().default({}),
  campaignId: z.string().uuid().optional(),
  eventId: z.string().uuid().optional(),
});

export const updateFormSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().max(2000).optional(),
  status: z.enum(['draft', 'active', 'archived']).optional(),
  fields: z.array(formFieldSchema).optional(),
  settings: formSettingsSchema.optional(),
  branding: formBrandingSchema.optional(),
  campaignId: z.string().uuid().nullable().optional(),
  eventId: z.string().uuid().nullable().optional(),
});

export const formFiltersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  type: z.enum(['donation', 'event_registration', 'contact']).optional(),
  status: z.enum(['draft', 'active', 'archived']).optional(),
});

export const submitFormSchema = z.object({
  fields: z.record(z.any()).default({}),
  donorEmail: z.string().email().optional(),
  donorName: z.string().max(255).optional(),
  amountCents: z.coerce.number().int().positive().optional(),
  coverFees: z.boolean().optional(),
  isRecurring: z.boolean().optional(),
  recurringFrequency: z.enum(['monthly', 'quarterly', 'annually']).optional(),
});

export type CreateFormDto = z.infer<typeof createFormSchema>;
export type UpdateFormDto = z.infer<typeof updateFormSchema>;
export type FormFiltersDto = z.infer<typeof formFiltersSchema>;
export type SubmitFormDto = z.infer<typeof submitFormSchema>;
