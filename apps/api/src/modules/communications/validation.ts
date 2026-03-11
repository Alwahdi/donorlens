import { z } from 'zod';

export const createCampaignSchema = z.object({
  name: z.string().min(1).max(255),
  subject: z.string().min(1).max(998),
  from_name: z.string().max(255).optional(),
  preview_text: z.string().max(255).optional(),
  html_content: z.string().min(1),
  text_content: z.string().optional(),
  segment_id: z.string().uuid().optional(),
  contact_ids: z.array(z.string().uuid()).max(500).optional(),
});

export const updateCampaignSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  subject: z.string().min(1).max(998).optional(),
  from_name: z.string().max(255).optional(),
  preview_text: z.string().max(255).optional(),
  html_content: z.string().min(1).optional(),
  text_content: z.string().optional(),
  segment_id: z.string().uuid().nullable().optional(),
  contact_ids: z.array(z.string().uuid()).max(500).nullable().optional(),
  scheduled_at: z.coerce.date().nullable().optional(),
  schedule_timezone: z.string().max(100).optional(),
});

export const sendTestEmailSchema = z.object({
  email: z.string().email(),
});

export const campaignFiltersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  status: z.enum(['draft', 'scheduled', 'sending', 'sent', 'failed', 'canceled']).optional(),
});

// ── Template Schemas ──────────────────────────────────────────────────────────

const templateCategoryEnum = z.enum([
  'general',
  'newsletter',
  'announcement',
  'fundraising',
  'event',
  'receipt',
  'onboarding',
  'follow-up',
]);

export const createTemplateSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().max(1000).optional(),
  category: templateCategoryEnum.default('general'),
  subject: z.string().max(998).optional(),
  html_content: z.string().min(1),
  text_content: z.string().optional(),
  preview_image: z.string().url().optional(),
});

export const updateTemplateSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().max(1000).nullable().optional(),
  category: templateCategoryEnum.optional(),
  subject: z.string().max(998).nullable().optional(),
  html_content: z.string().min(1).optional(),
  text_content: z.string().nullable().optional(),
  preview_image: z.string().url().nullable().optional(),
});

export const templateFiltersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  category: templateCategoryEnum.optional(),
});

export const saveAsTemplateSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().max(1000).optional(),
  category: templateCategoryEnum.optional(),
});

// ── A/B Variant Schemas ─────────────────────────────────────────────────────

export const createVariantSchema = z.object({
  variant_label: z.string().min(1).max(50),
  subject: z.string().min(1).max(998),
  html_content: z.string().min(1),
  text_content: z.string().optional(),
  preview_text: z.string().max(255).optional(),
  split_percent: z.coerce.number().int().min(1).max(100),
});

// ── Analytics Schemas ───────────────────────────────────────────────────────

export const analyticsFiltersSchema = z.object({
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
});

export const recipientFiltersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z
    .enum([
      'pending',
      'sent',
      'delivered',
      'opened',
      'clicked',
      'bounced',
      'failed',
      'unsubscribed',
    ])
    .optional(),
});

// ── Suppression Schemas ─────────────────────────────────────────────────────

const suppressionReasonEnum = z.enum([
  'hard_bounce',
  'soft_bounce',
  'spam_complaint',
  'manual',
  'unsubscribe',
]);

export const suppressionFiltersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  reason: suppressionReasonEnum.optional(),
  search: z.string().optional(),
});

export const manualSuppressionSchema = z.object({
  email: z.string().email(),
  reason: z.literal('manual'),
});

export const bulkUnsuppressionSchema = z.object({
  emails: z.array(z.string().email()).min(1).max(100),
});

export const updatePreferenceSchema = z.object({
  emailOptedOut: z.boolean(),
});

export const preferenceFiltersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateCampaignDto = z.infer<typeof createCampaignSchema>;
export type UpdateCampaignDto = z.infer<typeof updateCampaignSchema>;
export type CampaignFiltersDto = z.infer<typeof campaignFiltersSchema>;
export type CreateTemplateDto = z.infer<typeof createTemplateSchema>;
export type UpdateTemplateDto = z.infer<typeof updateTemplateSchema>;
export type TemplateFiltersDto = z.infer<typeof templateFiltersSchema>;
export type SaveAsTemplateDto = z.infer<typeof saveAsTemplateSchema>;
export type CreateVariantDto = z.infer<typeof createVariantSchema>;
export type SendTestEmailDto = z.infer<typeof sendTestEmailSchema>;
export type AnalyticsFiltersDto = z.infer<typeof analyticsFiltersSchema>;
export type RecipientFiltersDto = z.infer<typeof recipientFiltersSchema>;
export type SuppressionFiltersDto = z.infer<typeof suppressionFiltersSchema>;
export type ManualSuppressionDto = z.infer<typeof manualSuppressionSchema>;
export type BulkUnsuppressionDto = z.infer<typeof bulkUnsuppressionSchema>;
export type UpdatePreferenceDto = z.infer<typeof updatePreferenceSchema>;
export type PreferenceFiltersDto = z.infer<typeof preferenceFiltersSchema>;
