import { z } from 'zod';

export const NOTIFICATION_CATEGORIES = [
  'donations',
  'contacts',
  'campaigns',
  'events',
  'tasks',
  'payments',
  'members',
  'onboarding',
  'imports',
  'workflows',
  'communications',
  'ai',
  'support',
  'system',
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

export const updateSettingsSchema = z.object({
  soundEnabled: z.boolean().optional(),
  desktopEnabled: z.boolean().optional(),
  quietHoursEnabled: z.boolean().optional(),
  quietStart: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .optional(),
  quietEnd: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .optional(),
  digestFrequency: z.enum(['off', 'daily', 'weekly']).optional(),
  frequencyCapPerHour: z.number().int().min(1).max(200).optional(),
});

export const createChannelSchema = z.object({
  type: z.enum(['slack', 'teams', 'webhook']),
  name: z.string().min(1).max(100),
  config: z.record(z.unknown()),
  categories: z.array(z.enum(NOTIFICATION_CATEGORIES)).default([]),
});

export const updateChannelSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  config: z.record(z.unknown()).optional(),
  categories: z.array(z.enum(NOTIFICATION_CATEGORIES)).optional(),
  enabled: z.boolean().optional(),
});

export type NotificationFiltersDto = z.infer<typeof notificationFiltersSchema>;
export type UpdatePreferenceDto = z.infer<typeof updatePreferenceSchema>;
export type UpdateSettingsDto = z.infer<typeof updateSettingsSchema>;
export type CreateChannelDto = z.infer<typeof createChannelSchema>;
export type UpdateChannelDto = z.infer<typeof updateChannelSchema>;
