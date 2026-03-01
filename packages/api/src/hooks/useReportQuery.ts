import { useQuery } from '@tanstack/react-query';
import { reportApi } from '../api/reports';

export function useReportRunQuery(
  runId: string,
  options?: { refetchInterval?: number | false | ((query: any) => number | false | undefined) }
) {
  return useQuery({
    queryKey: ['report-run', runId],
    queryFn: () => reportApi.getRun(runId),
    enabled: !!runId,
    refetchInterval: options?.refetchInterval ?? false,
    staleTime: 0,
  });
}

export function useReportRunListQuery(params?: {
  page?: number;
  limit?: number;
  status?: string;
  reportType?: string;
}) {
  return useQuery({
    queryKey: ['report-runs', params],
    queryFn: () => reportApi.listRuns(params),
    staleTime: 30_000,
  });
}

export function useReportDefinitionListQuery(params?: { page?: number; limit?: number }) {
  return useQuery({
    queryKey: ['report-definitions', params],
    queryFn: () => reportApi.listDefinitions(params),
    staleTime: 60_000,
  });
}

export function useReportScheduleListQuery() {
  return useQuery({
    queryKey: ['report-schedules'],
    queryFn: () => reportApi.listSchedules(),
    staleTime: 60_000,
  });
}
