import { useMutation, useQueryClient } from '@tanstack/react-query';
import { reportApi } from '../api/reports';
import type {
  RunReportInput,
  CreateReportDefinitionInput,
  CreateScheduleInput,
  ExportFormat,
} from '../types/reports';

export function useReportMutations() {
  const queryClient = useQueryClient();

  const run = useMutation({
    mutationFn: (data: RunReportInput) => reportApi.run(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['report-runs'] });
    },
  });

  const createDefinition = useMutation({
    mutationFn: (data: CreateReportDefinitionInput) => reportApi.createDefinition(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['report-definitions'] });
    },
  });

  const deleteDefinition = useMutation({
    mutationFn: (id: string) => reportApi.deleteDefinition(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['report-definitions'] });
    },
  });

  const createSchedule = useMutation({
    mutationFn: (data: CreateScheduleInput) => reportApi.createSchedule(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['report-schedules'] });
    },
  });

  const deleteSchedule = useMutation({
    mutationFn: (id: string) => reportApi.deleteSchedule(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['report-schedules'] });
    },
  });

  const downloadExport = useMutation({
    mutationFn: ({ runId, format }: { runId: string; format: ExportFormat }) =>
      reportApi.downloadExport(runId, format),
    onSuccess: (objectUrl, { format }) => {
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = `report.${format}`;
      a.click();
      URL.revokeObjectURL(objectUrl);
    },
  });

  return {
    run,
    createDefinition,
    deleteDefinition,
    createSchedule,
    deleteSchedule,
    downloadExport,
  };
}
