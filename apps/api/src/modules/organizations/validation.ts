import { z } from 'zod';

// =============================================================================
// Request Schemas
// =============================================================================

const slugPattern = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

export const createOrganizationSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().optional(),
});

export const updateOrganizationSchema = createOrganizationSchema.partial().extend({
  slug: z
    .string()
    .min(3, 'Slug must be at least 3 characters')
    .max(60, 'Slug must be at most 60 characters')
    .regex(
      slugPattern,
      'Slug must be lowercase alphanumeric with hyphens, cannot start or end with a hyphen'
    )
    .optional(),
});

export const organizationFiltersSchema = z.object({
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
});

// =============================================================================
// Type Inference
// =============================================================================

export type CreateOrganizationDto = z.infer<typeof createOrganizationSchema>;
export type UpdateOrganizationDto = z.infer<typeof updateOrganizationSchema>;
export type OrganizationFiltersDto = z.infer<typeof organizationFiltersSchema>;
