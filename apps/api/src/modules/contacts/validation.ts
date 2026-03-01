import { z } from 'zod';

// =============================================================================
// Request Schemas
// =============================================================================

export const createContactSchema = z
  .object({
    // Identity
    firstName: z.string().min(1).max(100).optional(),
    lastName: z.string().min(1).max(100).optional(),
    email: z.string().email().max(255).optional().or(z.literal('')),
    phone: z.string().max(50).optional(),

    // Address
    addressLine1: z.string().max(255).optional(),
    addressLine2: z.string().max(255).optional(),
    city: z.string().max(100).optional(),
    state: z.string().max(50).optional(),
    postalCode: z.string().max(20).optional(),
    country: z.string().max(100).optional(),

    // Donor-specific
    donorStatus: z.enum(['active', 'lapsed', 'prospect', 'inactive']).default('prospect'),
    notes: z.string().max(10000).optional(),
    tags: z.array(z.string().max(100)).default([]),
    customFields: z.record(z.unknown()).default({}),
  })
  .refine(
    (data) => data.firstName || data.lastName || (data.email && data.email !== ''),
    { message: 'At least one of firstName, lastName, or email must be provided' },
  );

export const updateContactSchema = createContactSchema.innerType().partial().extend({
  totalGiven: z.number().min(0).optional(),
  totalGifts: z.number().int().min(0).optional(),
  lastGiftDate: z.string().optional().nullable(),
});

export const contactFiltersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  donorStatus: z.enum(['active', 'lapsed', 'prospect', 'inactive']).optional(),
  tag: z.string().optional(),
});

// =============================================================================
// Type Inference
// =============================================================================

export type CreateContactDto = z.infer<typeof createContactSchema>;
export type UpdateContactDto = z.infer<typeof updateContactSchema>;
export type ContactFiltersDto = z.infer<typeof contactFiltersSchema>;
