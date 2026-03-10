import { z } from 'zod';

export const submitFeedbackSchema = z.object({
  messageId: z.string().uuid(),
  conversationId: z.string().uuid(),
  rating: z.union([z.literal(-1), z.literal(1)]),
  comment: z.string().max(2000).optional(),
  tags: z.array(z.string().max(50)).max(10).optional(),
});

export const createExperimentSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  experimentType: z.enum(['prompt', 'model', 'tool_order', 'temperature', 'system_prompt']),
  targetFlag: z.string().max(100).optional(),
  variants: z
    .array(
      z.object({
        id: z.string().min(1).max(50),
        name: z.string().min(1).max(100),
        weight: z.number().min(0).max(100),
        config: z.object({
          model: z.string().optional(),
          temperature: z.number().min(0).max(2).optional(),
          systemPromptSuffix: z.string().max(5000).optional(),
          toolOrder: z.array(z.string()).optional(),
        }),
      })
    )
    .min(2)
    .max(10),
  minSampleSize: z.number().int().min(10).max(100000).default(100),
  confidenceLevel: z.number().min(0.8).max(0.99).default(0.95),
});

export const updateExperimentSchema = z.object({
  status: z.enum(['draft', 'running', 'paused', 'completed']).optional(),
  winnerVariant: z.string().max(50).optional(),
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional(),
});

export const analyticsQuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type SubmitFeedbackInput = z.infer<typeof submitFeedbackSchema>;
export type CreateExperimentInput = z.infer<typeof createExperimentSchema>;
export type UpdateExperimentInput = z.infer<typeof updateExperimentSchema>;
