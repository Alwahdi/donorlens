import { z } from 'zod';
import { WIDGET_TYPES } from './types.js';

const widgetInstanceSchema = z.object({
  id: z.string().min(1).max(100),
  type: z.enum(WIDGET_TYPES),
  x: z.number().int().min(0).max(11),
  y: z.number().int().min(0).max(100),
  w: z.number().int().min(1).max(12),
  h: z.number().int().min(1).max(8),
  config: z.record(z.unknown()).optional(),
});

export const saveLayoutSchema = z.object({
  widgets: z.array(widgetInstanceSchema).max(30),
  globalFilters: z.record(z.unknown()).default({}),
});

export const saveTemplateSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).default(''),
});

export type SaveLayoutInput = z.infer<typeof saveLayoutSchema>;
