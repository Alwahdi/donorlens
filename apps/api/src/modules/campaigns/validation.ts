import { z } from 'zod';

// =============================================================================
// Helpers
// =============================================================================

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 100);
}

// =============================================================================
// Request Schemas
// =============================================================================

const donationTierSchema = z.object({
  name: z.string().min(1).max(50),
  amount: z.number().positive(),
  description: z.string().max(200).optional(),
  emoji: z.string().max(4).optional(),
});

export const createCampaignSchema = z
  .object({
    name: z.string().min(1).max(255),
    slug: z
      .string()
      .min(1)
      .max(100)
      .regex(/^[a-z0-9-]+$/)
      .optional(),
    description: z.string().optional(),
    type: z.enum(['Annual', 'Special', 'Program', 'Capital']).optional(),
    status: z.enum(['draft', 'active', 'paused', 'completed']).default('draft'),
    goal_amount: z.number().positive().max(99_999_999, 'Goal cannot exceed $99,999,999').optional(),
    start_date: z.coerce.date().optional(),
    end_date: z.coerce.date().optional(),
    image_url: z.string().url().optional(),
    settings: z.record(z.unknown()).optional(),
    donation_tiers: z.array(donationTierSchema).max(8).nullable().optional(),
  })
  .transform((data) => ({
    ...data,
    slug: data.slug ?? slugify(data.name),
  }));

export const updateCampaignSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  slug: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  description: z.string().optional(),
  type: z.enum(['Annual', 'Special', 'Program', 'Capital']).optional(),
  status: z.enum(['draft', 'active', 'paused', 'completed']).optional(),
  goal_amount: z.number().positive().max(99_999_999, 'Goal cannot exceed $99,999,999').optional(),
  start_date: z.coerce.date().optional(),
  end_date: z.coerce.date().optional(),
  image_url: z.string().url().optional(),
  settings: z.record(z.unknown()).optional(),
  donation_tiers: z.array(donationTierSchema).max(8).nullable().optional(),
});

export const campaignFiltersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  status: z.enum(['draft', 'active', 'paused', 'completed']).optional(),
  type: z.enum(['Annual', 'Special', 'Program', 'Capital']).optional(),
  startDateFrom: z.coerce.date().optional(),
  startDateTo: z.coerce.date().optional(),
  raisedMin: z.coerce.number().min(0).optional(),
  raisedMax: z.coerce.number().min(0).optional(),
  sortBy: z.enum(['name', 'created_at', 'raised_amount', 'goal_amount', 'donor_count', 'start_date']).default('created_at'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const bulkStatusChangeSchema = z.object({
  campaignIds: z.array(z.string().uuid()).min(1).max(50),
  status: z.enum(['draft', 'active', 'paused', 'completed']),
});

export const saveAsTemplateSchema = z.object({
  templateName: z.string().min(1).max(255),
});

export const templateFiltersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const activityFiltersSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

// =============================================================================
// Type Inference
// =============================================================================

export type CreateCampaignDto = z.infer<typeof createCampaignSchema>;
export type UpdateCampaignDto = z.infer<typeof updateCampaignSchema>;
export type CampaignFiltersDto = z.infer<typeof campaignFiltersSchema>;
