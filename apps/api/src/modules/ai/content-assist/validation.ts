import { z } from 'zod';

export const contentAssistRequestSchema = z.object({
  recipeId: z.string().min(1),
  context: z.record(z.unknown()),
  tone: z.enum(['professional', 'warm', 'casual', 'urgent', 'grateful']).optional(),
  variants: z.number().int().min(1).max(3).optional().default(1),
});
