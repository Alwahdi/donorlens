import { z } from 'zod';

const ALLOWED_FIELDS = [
  'totalGiven',
  'totalGifts',
  'donorStatus',
  'lastGiftDate',
  'firstName',
  'lastName',
  'createdAt',
  'addressLine1',
  'postalCode',
  'city',
  'state',
  'country',
  'email',
  'tags',
] as const;

const ALLOWED_OPERATORS = [
  '=',
  '!=',
  '>',
  '<',
  '>=',
  '<=',
  'between',
  'before',
  'after',
  'contains',
  'containsAny',
  'startsWith',
  'endsWith',
  'in',
  'isNull',
  'isNotNull',
] as const;

const ruleSchema = z.object({
  field: z.enum(ALLOWED_FIELDS),
  operator: z.enum(ALLOWED_OPERATORS),
  value: z
    .union([z.string(), z.number(), z.boolean(), z.array(z.union([z.string(), z.number()]))])
    .nullable(),
});

export const ruleGroupSchema: z.ZodType<any> = z.object({
  combinator: z.enum(['and', 'or']),
  rules: z.array(z.union([ruleSchema, z.lazy(() => ruleGroupSchema)])),
});

export const createSegmentSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  rules: ruleGroupSchema.default({ combinator: 'and', rules: [] }),
  isDynamic: z.boolean().default(true),
});

export const updateSegmentSchema = createSegmentSchema.partial();

export const segmentFiltersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateSegmentDto = z.infer<typeof createSegmentSchema>;
export type UpdateSegmentDto = z.infer<typeof updateSegmentSchema>;
export type SegmentFiltersDto = z.infer<typeof segmentFiltersSchema>;
