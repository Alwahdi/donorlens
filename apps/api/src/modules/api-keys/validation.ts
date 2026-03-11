import { z } from 'zod';
import { API_KEY_SCOPES } from './types.js';

export const createApiKeySchema = z.object({
  name: z.string().min(1).max(100),
  scopes: z.array(z.enum(API_KEY_SCOPES)).min(1, 'At least one scope is required'),
  expiresAt: z.string().nullable().optional(),
});

export type CreateApiKeyInput = z.infer<typeof createApiKeySchema>;
