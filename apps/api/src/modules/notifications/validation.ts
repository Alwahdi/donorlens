import { z } from 'zod';

export const NOTIFICATION_CATEGORIES = [
  'donations', 'contacts', 'campaigns', 'events', 'tasks',
  'payments', 'members', 'onboarding', 'imports', 'workflows',
  'communications', 'ai', 'system',
] as const;

export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

export const notificationFiltersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  category: z.enum(NOTIFICATION_CATEGORIES).optional(),
  unreadOnly: z.coerce.boolean().optional(),
});

export const updatePreferenceSchema = z.object({
  category: z.enum(NOTIFICATION_CATEGORIES),
  inApp: z.boolean().optional(),
  email: z.boolean().optional(),
});

export const bulkUpdatePreferencesSchema = z.array(updatePreferenceSchema).min(1).max(50);

export type NotificationFiltersDto = z.infer<typeof notificationFiltersSchema>;
export type UpdatePreferenceDto = z.infer<typeof updatePreferenceSchema>;
