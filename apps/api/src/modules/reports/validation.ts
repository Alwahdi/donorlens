import { z } from 'zod';

export const reportParametersSchema = z.object({
  fiscalYear: z.number().int().min(2000).max(2100).optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  campaignId: z.string().uuid().optional(),
  campaignIds: z.array(z.string().uuid()).max(20).optional(),
  donorStatus: z.array(z.enum(['active', 'lapsed', 'prospect', 'inactive'])).optional(),
  minAmount: z.number().min(0).optional(),
  maxAmount: z.number().min(0).optional(),
  limit: z.number().int().min(1).max(10000).default(1000),
  groupBy: z.string().optional(),
  compareYear: z.number().int().min(2000).max(2100).optional(),
});

const reportTypeEnum = z.enum([
  'lybunt',
  'sybunt',
  'donor_retention',
  'donor_acquisition',
  'top_donors',
  'campaign_roi',
  'giving_frequency',
  'recurring_donors',
  'event_roi',
  'year_over_year',
]);

export const createReportDefinitionSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().max(2000).optional(),
  reportType: reportTypeEnum,
  parameters: reportParametersSchema.default({}),
});

export const runReportSchema = z.object({
  definitionId: z.string().uuid().optional(),
  reportType: reportTypeEnum.optional(),
  parameters: reportParametersSchema.default({}),
  formats: z.array(z.enum(['pdf', 'csv', 'xlsx'])).default([]),
});

export const createScheduleSchema = z.object({
  definitionId: z.string().uuid(),
  name: z.string().min(1).max(255),
  cronExpression: z.string().min(9),
  timezone: z.string().default('America/New_York'),
  formats: z.array(z.enum(['pdf', 'csv', 'xlsx'])).min(1),
  recipientEmails: z.array(z.string().email()).min(1).max(20),
});

export const reportListFiltersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  reportType: reportTypeEnum.optional(),
  status: z.enum(['pending', 'running', 'completed', 'failed', 'cancelled']).optional(),
});

export type RunReportDto = z.infer<typeof runReportSchema>;
export type CreateReportDefinitionDto = z.infer<typeof createReportDefinitionSchema>;
export type CreateScheduleDto = z.infer<typeof createScheduleSchema>;
export type ReportListFiltersDto = z.infer<typeof reportListFiltersSchema>;
