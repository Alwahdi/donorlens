import { z } from 'zod';
import { VALID_MODULES } from './types.js';

const viewStateSchema = z
  .object({
    sorting: z.array(z.object({ id: z.string(), desc: z.boolean() })).optional(),
    columnFilters: z.array(z.object({ id: z.string(), value: z.unknown() })).optional(),
    globalFilter: z.string().optional(),
    columnVisibility: z.record(z.boolean()).optional(),
    columnOrder: z.array(z.string()).optional(),
    pagination: z.object({ pageIndex: z.number(), pageSize: z.number() }).optional(),
  })
  .passthrough();

export const createViewSchema = z.object({
  module: z.enum(VALID_MODULES),
  name: z.string().min(1).max(100),
  description: z.string().max(500).nullish(),
  state: viewStateSchema,
  isShared: z.boolean().default(false),
  icon: z.string().max(50).nullish(),
  color: z.string().max(50).nullish(),
});

export const updateViewSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).nullish(),
  state: viewStateSchema.optional(),
  isShared: z.boolean().optional(),
  isDefault: z.boolean().optional(),
  icon: z.string().max(50).nullish(),
  color: z.string().max(50).nullish(),
  sortOrder: z.number().int().min(0).optional(),
});

export const reorderViewsSchema = z.object({
  module: z.enum(VALID_MODULES),
  viewIds: z.array(z.string().uuid()),
});

export type CreateViewInput = z.infer<typeof createViewSchema>;
export type UpdateViewInput = z.infer<typeof updateViewSchema>;
