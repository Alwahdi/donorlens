import { z } from 'zod';

export const updatePreferenceSchema = z.object({
  key: z.string().min(1),
  value: z.record(z.unknown()),
  source: z.enum(['manual']).default('manual'),
});

export const generateBriefingSchema = z.object({
  timezone: z.string().optional().default('America/New_York'),
});

export const contextualInsightSchema = z.object({
  entityType: z.enum(['donor', 'campaign', 'event']),
  entityId: z.string().uuid(),
});

export const smartSuggestSchema = z.object({
  context: z.enum(['segment_builder', 'email_composer', 'campaign_wizard', 'donor_form']),
  currentData: z.record(z.unknown()).optional(),
});
