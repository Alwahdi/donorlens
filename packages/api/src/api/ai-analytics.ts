import { apiClient } from '../client';
import type {
  AIFeedback,
  AIAnalyticsOverview,
  AIToolMetrics,
  AIAttributionMetrics,
  AIFeedbackMetrics,
  AIExperiment,
  ExperimentResults,
  SubmitFeedbackInput,
  CreateExperimentInput,
  UpdateExperimentInput,
} from '../types/ai-analytics';

function qs(params: Record<string, string | undefined>): string {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined) as [string, string][];
  return entries.length > 0 ? '?' + new URLSearchParams(entries).toString() : '';
}

export const aiAnalyticsApi = {
  submitFeedback: (input: SubmitFeedbackInput): Promise<AIFeedback> =>
    apiClient.post('/api/ai/feedback', input),

  getFeedback: (messageId: string): Promise<AIFeedback | null> =>
    apiClient.get('/api/ai/feedback/' + messageId),

  retractFeedback: (feedbackId: string): Promise<void> =>
    apiClient.delete('/api/ai/feedback/' + feedbackId),

  listExperiments: (status?: string): Promise<AIExperiment[]> =>
    apiClient.get('/api/ai/experiments' + qs({ status })),

  createExperiment: (input: CreateExperimentInput): Promise<AIExperiment> =>
    apiClient.post('/api/ai/experiments', input),

  updateExperiment: (id: string, input: UpdateExperimentInput): Promise<AIExperiment> =>
    apiClient.patch('/api/ai/experiments/' + id, input),

  getExperimentResults: (id: string): Promise<ExperimentResults> =>
    apiClient.get('/api/ai/experiments/' + id + '/results'),

  deleteExperiment: (id: string): Promise<void> => apiClient.delete('/api/ai/experiments/' + id),

  getOverview: (from?: string, to?: string): Promise<AIAnalyticsOverview> =>
    apiClient.get('/api/ai/analytics/overview' + qs({ from, to })),

  getToolMetrics: (from?: string, to?: string): Promise<AIToolMetrics[]> =>
    apiClient.get('/api/ai/analytics/tools' + qs({ from, to })),

  getAttributionMetrics: (from?: string, to?: string): Promise<AIAttributionMetrics[]> =>
    apiClient.get('/api/ai/analytics/attribution' + qs({ from, to })),

  getFeedbackMetrics: (from?: string, to?: string): Promise<AIFeedbackMetrics> =>
    apiClient.get('/api/ai/analytics/feedback' + qs({ from, to })),
};
