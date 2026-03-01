import { z } from 'zod';

export const createCampaignSchema = z.object({
  name: z.string().min(1).max(255),
  subject: z.string().min(1).max(998),
  from_name: z.string().max(255).optional(),
  preview_text: z.string().max(255).optional(),
  html_content: z.string().min(1),
  text_content: z.string().optional(),
  segment_id: z.string().uuid().optional(),
});

export const updateCampaignSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  subject: z.string().min(1).max(998).optional(),
  from_name: z.string().max(255).optional(),
  preview_text: z.string().max(255).optional(),
  html_content: z.string().min(1).optional(),
  text_content: z.string().optional(),
  segment_id: z.string().uuid().nullable().optional(),
  scheduled_at: z.coerce.date().optional(),
});

export const campaignFiltersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  status: z.enum(['draft', 'scheduled', 'sending', 'sent', 'failed', 'canceled']).optional(),
});

export type CreateCampaignDto = z.infer<typeof createCampaignSchema>;
export type UpdateCampaignDto = z.infer<typeof updateCampaignSchema>;
export type CampaignFiltersDto = z.infer<typeof campaignFiltersSchema>;
