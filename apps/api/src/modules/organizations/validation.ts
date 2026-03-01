import { z } from 'zod';

// =============================================================================
// Request Schemas
// =============================================================================

export const createOrganizationSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().optional(),
  // TODO: Add your fields here
});

export const updateOrganizationSchema = createOrganizationSchema.partial();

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
