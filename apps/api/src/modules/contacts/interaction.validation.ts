import { z } from 'zod';

export const createInteractionSchema = z.object({
  type: z.enum(['call', 'email', 'meeting', 'note', 'task']),
  subject: z.string().min(1).max(255),
  description: z.string().max(10000).optional(),
  occurredAt: z.string().datetime().optional(),
  followUpDate: z.string().optional().nullable(),
  followUpNote: z.string().max(500).optional(),
  metadata: z.record(z.unknown()).default({}),
});

export const interactionFiltersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  type: z.enum(['call', 'email', 'meeting', 'note', 'task']).optional(),
});

export type CreateInteractionDto = z.infer<typeof createInteractionSchema>;
export type InteractionFiltersDto = z.infer<typeof interactionFiltersSchema>;
