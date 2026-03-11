import { z } from 'zod';

export const bulkContactUpdateSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(500),
  changes: z
    .object({
      donorStatus: z.enum(['active', 'lapsed', 'prospect', 'inactive']).optional(),
      tags: z.array(z.string()).optional(),
    })
    .refine(
      (obj) => Object.values(obj).some((v) => v !== undefined),
      'At least one change required'
    ),
});

export const bulkDeleteSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(500),
});

export const bulkTagSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(500),
  tags: z.array(z.string().min(1)).min(1),
  action: z.enum(['add', 'remove']),
});

export const bulkDonationUpdateSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(500),
  changes: z
    .object({
      notes: z.string().optional(),
      tags: z.array(z.string()).optional(),
    })
    .refine(
      (obj) => Object.values(obj).some((v) => v !== undefined),
      'At least one change required'
    ),
});

export type BulkContactUpdateDto = z.infer<typeof bulkContactUpdateSchema>;
export type BulkDeleteDto = z.infer<typeof bulkDeleteSchema>;
export type BulkTagDto = z.infer<typeof bulkTagSchema>;
export type BulkDonationUpdateDto = z.infer<typeof bulkDonationUpdateSchema>;
