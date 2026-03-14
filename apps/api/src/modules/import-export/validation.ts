import { z } from 'zod';

export const transformRuleSchema = z.object({
  id: z.string(),
  type: z.enum([
    'value_map',
    'concatenate',
    'split',
    'date_normalize',
    'currency_clean',
    'phone_normalize',
    'case_transform',
    'trim_whitespace',
    'regex_replace',
    'conditional_set',
    'default_value',
    'address_parse',
  ]),
  sourceField: z.string(),
  targetField: z.string().optional(),
  config: z.record(z.any()),
  order: z.number().int().min(0),
});

export const transformConfigSchema = z.object({
  rules: z.array(transformRuleSchema).max(50),
});

export const uploadSchema = z.object({
  entityType: z.enum(['contacts', 'donations', 'campaigns', 'events']).optional(),
  presetId: z.string().optional(),
  sheetName: z.string().optional(),
});

export const applyMappingSchema = z.object({
  columnMapping: z.record(z.string(), z.string()),
  duplicateStrategy: z.enum(['skip', 'update', 'create']).default('skip'),
  entityType: z.enum(['contacts', 'donations', 'campaigns', 'events']).optional(),
  transformRules: z.array(transformRuleSchema).max(50).optional(),
});

export const transformPreviewSchema = z.object({
  transformRules: z.array(transformRuleSchema).max(50),
});

export const exportSchema = z.object({
  entityType: z.enum(['contacts', 'donations', 'campaigns', 'events']),
  format: z.enum(['csv', 'xlsx', 'pdf']).default('csv'),
  columns: z.array(z.string()).optional(),
  filters: z.record(z.string(), z.any()).optional(),
});

export const importHistoryFiltersSchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
});

export const createMappingTemplateSchema = z.object({
  name: z.string().min(1).max(100),
  entityType: z.enum(['contacts', 'donations', 'campaigns', 'events']),
  columnMapping: z.record(z.string(), z.string()),
  sourcePlatform: z.string().max(100).optional(),
});

export const updateMappingTemplateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  columnMapping: z.record(z.string(), z.string()).optional(),
  isDefault: z.boolean().optional(),
});

export const listMappingTemplatesSchema = z.object({
  entityType: z.enum(['contacts', 'donations', 'campaigns', 'events']).optional(),
});

export const fuzzyDedupConfigSchema = z.object({
  enabled: z.boolean().default(true),
  threshold: z.number().min(0).max(1).default(0.3),
  fields: z.array(z.string()).min(1).max(10),
});
