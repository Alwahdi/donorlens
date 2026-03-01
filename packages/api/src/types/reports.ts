export type ReportType =
  | 'lybunt'
  | 'sybunt'
  | 'donor_retention'
  | 'donor_acquisition'
  | 'top_donors'
  | 'campaign_roi'
  | 'giving_frequency'
  | 'recurring_donors'
  | 'event_roi'
  | 'year_over_year';

export type ReportStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
export type ExportFormat = 'pdf' | 'csv' | 'xlsx';
export type TriggeredBy = 'manual' | 'schedule' | 'api';

export interface ReportParameters {
  fiscalYear?: number;
  dateFrom?: string;
  dateTo?: string;
  campaignId?: string;
  campaignIds?: string[];
  donorStatus?: string[];
  minAmount?: number;
  maxAmount?: number;
  limit?: number;
  groupBy?: string;
  compareYear?: number;
}

export interface ColumnDefinition {
  key: string;
  label: string;
  type: 'string' | 'currency' | 'number' | 'percent' | 'date';
  width?: number;
}

export interface ReportResult {
  rows: Record<string, any>[];
  summary: Record<string, number | string>;
  columns: ColumnDefinition[];
}

export interface ReportDefinition {
  id: string;
  organizationId: string;
  name: string;
  description?: string;
  reportType: ReportType;
  parameters: ReportParameters;
  isTemplate: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ReportRun {
  id: string;
  organizationId: string;
  definitionId?: string;
  reportType: ReportType;
  parameters: ReportParameters;
  status: ReportStatus;
  resultRows?: number;
  resultSummary?: Record<string, unknown>;
  errorMessage?: string;
  startedAt?: string;
  completedAt?: string;
  durationMs?: number;
  triggeredBy: TriggeredBy;
  createdAt: string;
}

export interface ReportSchedule {
  id: string;
  organizationId: string;
  definitionId: string;
  name: string;
  cronExpression: string;
  timezone: string;
  formats: ExportFormat[];
  recipientEmails: string[];
  isActive: boolean;
  lastRunAt?: string;
  nextRunAt?: string;
  createdAt: string;
}

export interface RunReportInput {
  reportType: ReportType;
  parameters?: ReportParameters;
  definitionId?: string;
  formats?: ExportFormat[];
}

export interface CreateReportDefinitionInput {
  name: string;
  description?: string;
  reportType: ReportType;
  parameters?: ReportParameters;
  isTemplate?: boolean;
}

export interface CreateScheduleInput {
  definitionId: string;
  name: string;
  cronExpression: string;
  timezone?: string;
  formats?: ExportFormat[];
  recipientEmails?: string[];
}

export interface RunReportResponse {
  runId: string;
  status: ReportStatus;
  message: string;
}

export interface ReportRunWithResult extends ReportRun {
  result?: ReportResult;
}

export interface PaginatedReportRuns {
  runs: ReportRun[];
  total: number;
  page: number;
  limit: number;
}

export interface PaginatedReportDefinitions {
  definitions: ReportDefinition[];
  total: number;
  page: number;
  limit: number;
}
