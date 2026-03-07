import { z } from 'zod';

export const updateReceiptSettingsSchema = z.object({
  headerText: z.string().max(500).optional().nullable(),
  footerText: z.string().max(500).optional().nullable(),
  legalText: z.string().max(2000).optional().nullable(),
  signatureName: z.string().max(255).optional().nullable(),
  signatureTitle: z.string().max(255).optional().nullable(),
  logoUrl: z.string().url().max(1024).optional().nullable(),
  receiptPrefix: z.string().max(20).optional(),
  includeEin: z.boolean().optional(),
  includeAddress: z.boolean().optional(),
  includeLogo: z.boolean().optional(),
});

export const receiptLogFiltersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  receiptType: z.enum(['individual', 'year_end']).optional(),
  fiscalYear: z.coerce.number().int().optional(),
  contactId: z.string().uuid().optional(),
  status: z.enum(['generated', 'sent', 'failed', 'downloaded']).optional(),
  batchId: z.string().uuid().optional(),
});

export const batchGenerateSchema = z.object({
  sendEmail: z.boolean().default(false),
  contactIds: z.array(z.string().uuid()).optional(),
});

export type UpdateReceiptSettingsDto = z.infer<typeof updateReceiptSettingsSchema>;
export type ReceiptLogFiltersDto = z.infer<typeof receiptLogFiltersSchema>;
export type BatchGenerateDto = z.infer<typeof batchGenerateSchema>;
