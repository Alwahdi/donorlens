import { z } from 'zod';

export const createDataRequestSchema = z.object({
  contactId: z.string().uuid(),
  type: z.enum(['export', 'erasure']),
});

export const updateConsentSchema = z.object({
  contactId: z.string().uuid(),
  consentType: z.string().min(1).max(100),
  granted: z.boolean(),
  source: z.string().min(1).max(100).default('dashboard'),
});

export const dataRetentionPolicySchema = z.object({
  entityType: z.enum(['donations', 'communications', 'activity_logs', 'form_submissions']),
  retentionDays: z.number().int().min(30).max(3650),
  action: z.enum(['anonymize', 'delete']),
  enabled: z.boolean(),
});
