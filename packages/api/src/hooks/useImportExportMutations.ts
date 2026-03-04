import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { importExportApi } from '../api/import-export';
import type { ImportEntityType, ApplyMappingInput, ExportInput } from '../types/import-export';

export const importExportKeys = {
  all: ['import-export'] as const,
  history: () => [...importExportKeys.all, 'history'] as const,
  job: (id: string) => [...importExportKeys.all, 'job', id] as const,
  presets: () => [...importExportKeys.all, 'presets'] as const,
};

export function useImportPresetsQuery() {
  return useQuery({
    queryKey: importExportKeys.presets(),
    queryFn: () => importExportApi.getPresets(),
    staleTime: Infinity,
  });
}

export function useImportHistoryQuery(page = 1, limit = 20) {
  return useQuery({
    queryKey: [...importExportKeys.history(), page, limit],
    queryFn: () => importExportApi.getHistory(page, limit),
  });
}

export function useImportJobQuery(jobId: string | null) {
  return useQuery({
    queryKey: importExportKeys.job(jobId ?? ''),
    queryFn: () => importExportApi.getJob(jobId!),
    enabled: !!jobId,
  });
}

export function useImportExportMutations() {
  const queryClient = useQueryClient();

  const upload = useMutation({
    mutationFn: ({ file, entityType, presetId }: { file: File; entityType: ImportEntityType; presetId?: string }) =>
      importExportApi.upload(file, entityType, presetId),
  });

  const applyMapping = useMutation({
    mutationFn: ({ jobId, input }: { jobId: string; input: ApplyMappingInput }) =>
      importExportApi.applyMapping(jobId, input),
  });

  const execute = useMutation({
    mutationFn: (jobId: string) => importExportApi.execute(jobId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: importExportKeys.history() });
    },
  });

  const analyze = useMutation({
    mutationFn: (jobId: string) => importExportApi.analyze(jobId),
  });

  const exportData = useMutation({
    mutationFn: (input: ExportInput) => importExportApi.exportData(input),
  });

  return { upload, applyMapping, execute, analyze, exportData };
}
