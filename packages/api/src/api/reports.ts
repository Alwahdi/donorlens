import { apiClient } from '../client';
import type {
  ReportRun,
  ReportRunWithResult,
  ReportDefinition,
  ReportSchedule,
  RunReportInput,
  RunReportResponse,
  CreateReportDefinitionInput,
  CreateScheduleInput,
  PaginatedReportRuns,
  PaginatedReportDefinitions,
  ExportFormat,
} from '../types/reports';
import { API_BASE_URL } from '../client';

export const reportApi = {
  // Run a report (async — returns runId)
  run: (data: RunReportInput, idempotencyKey?: string): Promise<RunReportResponse> =>
    apiClient.post('/api/reports/run', data, {
      headers: { 'Idempotency-Key': idempotencyKey ?? crypto.randomUUID() },
    }),

  // Get run status + result (once completed)
  getRun: (runId: string): Promise<ReportRunWithResult> =>
    apiClient.get(`/api/reports/runs/${runId}`),

  // List runs with pagination
  listRuns: (params?: {
    page?: number;
    limit?: number;
    status?: string;
    reportType?: string;
  }): Promise<PaginatedReportRuns> => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.status) qs.set('status', params.status);
    if (params?.reportType) qs.set('reportType', params.reportType);
    return apiClient.get(`/api/reports/runs?${qs}`);
  },

  // Download export — returns object URL
  downloadExport: async (runId: string, format: ExportFormat): Promise<string> => {
    const response = await fetch(
      `${API_BASE_URL}/api/reports/runs/${runId}/download?format=${format}`,
      {
        credentials: 'include',
      }
    );
    if (!response.ok) throw new Error('Failed to download report');
    const blob = await response.blob();
    return URL.createObjectURL(blob);
  },

  // Saved report definitions
  listDefinitions: (params?: {
    page?: number;
    limit?: number;
  }): Promise<PaginatedReportDefinitions> => {
    const qs = new URLSearchParams();
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    return apiClient.get(`/api/reports?${qs}`);
  },

  createDefinition: (data: CreateReportDefinitionInput, idempotencyKey?: string): Promise<ReportDefinition> =>
    apiClient.post('/api/reports', data, {
      headers: { 'Idempotency-Key': idempotencyKey ?? crypto.randomUUID() },
    }),

  deleteDefinition: (id: string): Promise<void> => apiClient.delete(`/api/reports/${id}`),

  // Schedules
  listSchedules: (): Promise<ReportSchedule[]> => apiClient.get('/api/reports/schedules'),

  createSchedule: (data: CreateScheduleInput, idempotencyKey?: string): Promise<ReportSchedule> =>
    apiClient.post('/api/reports/schedules', data, {
      headers: { 'Idempotency-Key': idempotencyKey ?? crypto.randomUUID() },
    }),

  deleteSchedule: (id: string): Promise<void> => apiClient.delete(`/api/reports/schedules/${id}`),
};
