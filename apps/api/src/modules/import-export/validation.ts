import { z } from 'zod';

export const uploadSchema = z.object({
  entityType: z.enum(['contacts', 'donations', 'campaigns', 'events']).optional(),
  presetId: z.string().optional(),
});

export const applyMappingSchema = z.object({
  columnMapping: z.record(z.string(), z.string()),
  duplicateStrategy: z.enum(['skip', 'update', 'create']).default('skip'),
  entityType: z.enum(['contacts', 'donations', 'campaigns', 'events']).optional(),
});

export const exportSchema = z.object({
  entityType: z.enum(['contacts', 'donations', 'campaigns', 'events']),
  format: z.enum(['csv', 'xlsx']).default('csv'),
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
