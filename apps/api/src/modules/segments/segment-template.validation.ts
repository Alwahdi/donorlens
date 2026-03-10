import { z } from 'zod';
import { ruleGroupSchema } from './validation.js';

const CATEGORIES = ['engagement', 'retention', 'acquisition', 'loyalty', 'custom'] as const;

export const createSegmentTemplateSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  category: z.enum(CATEGORIES).default('custom'),
  icon: z.string().max(50).optional(),
  rules: ruleGroupSchema,
});

export const updateSegmentTemplateSchema = createSegmentTemplateSchema.partial();

export const segmentTemplateFiltersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  category: z.enum(CATEGORIES).optional(),
});

export type CreateSegmentTemplateDto = z.infer<typeof createSegmentTemplateSchema>;
export type UpdateSegmentTemplateDto = z.infer<typeof updateSegmentTemplateSchema>;
export type SegmentTemplateFiltersDto = z.infer<typeof segmentTemplateFiltersSchema>;
