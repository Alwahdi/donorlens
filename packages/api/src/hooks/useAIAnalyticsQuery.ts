import { useQuery } from '@tanstack/react-query';
import { aiAnalyticsApi } from '../api/ai-analytics';

export const aiAnalyticsKeys = {
  all: ['ai-analytics'] as const,
  overview: (from?: string, to?: string) => [...aiAnalyticsKeys.all, 'overview', from, to] as const,
  tools: (from?: string, to?: string) => [...aiAnalyticsKeys.all, 'tools', from, to] as const,
  attribution: (from?: string, to?: string) =>
    [...aiAnalyticsKeys.all, 'attribution', from, to] as const,
  feedback: (from?: string, to?: string) => [...aiAnalyticsKeys.all, 'feedback', from, to] as const,
  experiments: (status?: string) => ['ai-experiments', status] as const,
  experimentResults: (id: string) => ['ai-experiments', id, 'results'] as const,
};

export function useAIOverviewQuery(from?: string, to?: string) {
  return useQuery({
    queryKey: aiAnalyticsKeys.overview(from, to),
    queryFn: () => aiAnalyticsApi.getOverview(from, to),
    staleTime: 60_000,
  });
}

export function useAIToolMetricsQuery(from?: string, to?: string) {
  return useQuery({
    queryKey: aiAnalyticsKeys.tools(from, to),
    queryFn: () => aiAnalyticsApi.getToolMetrics(from, to),
    staleTime: 60_000,
  });
}

export function useAIAttributionQuery(from?: string, to?: string) {
  return useQuery({
    queryKey: aiAnalyticsKeys.attribution(from, to),
    queryFn: () => aiAnalyticsApi.getAttributionMetrics(from, to),
    staleTime: 60_000,
  });
}

export function useAIFeedbackMetricsQuery(from?: string, to?: string) {
  return useQuery({
    queryKey: aiAnalyticsKeys.feedback(from, to),
    queryFn: () => aiAnalyticsApi.getFeedbackMetrics(from, to),
    staleTime: 60_000,
  });
}

export function useAIExperimentsQuery(status?: string) {
  return useQuery({
    queryKey: aiAnalyticsKeys.experiments(status),
    queryFn: () => aiAnalyticsApi.listExperiments(status),
    staleTime: 30_000,
  });
}

export function useAIExperimentResultsQuery(id: string) {
  return useQuery({
    queryKey: aiAnalyticsKeys.experimentResults(id),
    queryFn: () => aiAnalyticsApi.getExperimentResults(id),
    enabled: !!id,
    staleTime: 30_000,
  });
}
