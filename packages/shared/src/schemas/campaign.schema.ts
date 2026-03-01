import { z } from 'zod';

export const campaignStatusSchema = z.enum(['draft', 'active', 'paused', 'completed']);

export const createCampaignSchema = z.object({
  organization_id: z.string().uuid(),
  name: z.string().min(1).max(255),
  slug: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9-]+$/),
  description: z.string().optional(),
  goal_amount: z.number().positive().optional(),
  status: campaignStatusSchema.default('draft'),
  start_date: z.coerce.date().optional(),
  end_date: z.coerce.date().optional(),
  image_url: z.string().url().optional(),
  settings: z.record(z.unknown()).optional(),
});

export const updateCampaignSchema = createCampaignSchema.omit({ organization_id: true }).partial();

export const campaignFiltersSchema = z.object({
  status: campaignStatusSchema.optional(),
  page: z.number().int().positive().default(1),
  limit: z.number().int().positive().max(100).default(20),
});

export type CreateCampaignInput = z.infer<typeof createCampaignSchema>;
export type UpdateCampaignInput = z.infer<typeof updateCampaignSchema>;
export type CampaignFilters = z.infer<typeof campaignFiltersSchema>;
