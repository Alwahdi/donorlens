import { z } from 'zod';
import { ALL_WEBHOOK_EVENTS } from './types.js';

export const createWebhookSchema = z.object({
  url: z.string().url().startsWith('https://'),
  events: z.array(z.enum(ALL_WEBHOOK_EVENTS as [string, ...string[]])).min(1),
  description: z.string().max(255).optional(),
  enabled: z.boolean().default(true),
});

export const updateWebhookSchema = createWebhookSchema.partial();
