import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { importExportApi } from '../api/import-export';
import type {
  ImportEntityType,
  ImportExportFormat,
  ApplyMappingInput,
} from '../types/import-export';

export const importExportKeys = {
  all: ['import-export'] as const,
  history: () => [...importExportKeys.all, 'history'] as const,
  job: (id: string) => [...importExportKeys.all, 'job', id] as const,
  progress: (id: string) => [...importExportKeys.all, 'progress', id] as const,
  presets: () => [...importExportKeys.all, 'presets'] as const,
  templates: (entityType?: string) => [...importExportKeys.all, 'templates', entityType] as const,
  exportColumns: (entityType: string) =>
    [...importExportKeys.all, 'export-columns', entityType] as const,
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

export function useImportProgressQuery(jobId: string | null, enabled = false) {
  return useQuery({
    queryKey: importExportKeys.progress(jobId ?? ''),
    queryFn: () => importExportApi.getProgress(jobId!),
    enabled: !!jobId && enabled,
    refetchInterval: enabled ? 1000 : false,
  });
}

export function useMappingTemplatesQuery(entityType?: ImportEntityType) {
  return useQuery({
    queryKey: importExportKeys.templates(entityType),
    queryFn: () => importExportApi.listTemplates(entityType),
  });
}

export function useExportColumnsQuery(entityType: ImportEntityType) {
  return useQuery({
    queryKey: importExportKeys.exportColumns(entityType),
    queryFn: () => importExportApi.getExportColumns(entityType),
    staleTime: Infinity,
  });
}

const ENTITY_INVALIDATION_KEYS = [
  ['donors'],
  ['contacts'],
  ['campaigns', 'list'],
  ['events', 'list'],
  ['donations'],
  ['dashboard-stats'],
];

export function useImportExportMutations() {
  const queryClient = useQueryClient();

  function invalidateEntityCaches() {
    queryClient.invalidateQueries({ queryKey: importExportKeys.history() });
    for (const key of ENTITY_INVALIDATION_KEYS) {
      queryClient.invalidateQueries({ queryKey: key });
    }
  }

  const upload = useMutation({
    mutationFn: ({
      file,
      entityType,
      presetId,
    }: {
      file: File;
      entityType?: ImportEntityType;
      presetId?: string;
    }) => importExportApi.upload(file, entityType, presetId),
  });

  const applyMapping = useMutation({
    mutationFn: ({
      jobId,
      input,
    }: {
      jobId: string;
      input: ApplyMappingInput & { entityType?: ImportEntityType };
    }) => importExportApi.applyMapping(jobId, input),
  });

  const execute = useMutation({
    mutationFn: (jobId: string) => importExportApi.execute(jobId),
    onSuccess: () => invalidateEntityCaches(),
  });

  const analyze = useMutation({
    mutationFn: (jobId: string) => importExportApi.analyze(jobId),
  });

  const undo = useMutation({
    mutationFn: (jobId: string) => importExportApi.undo(jobId),
    onSuccess: () => invalidateEntityCaches(),
  });

  const exportData = useMutation({
    mutationFn: (input: {
      entityType: ImportEntityType;
      format: ImportExportFormat;
      columns?: string[];
      filters?: Record<string, any>;
    }) => importExportApi.exportData(input),
  });

  const createTemplate = useMutation({
    mutationFn: (data: {
      name: string;
      entityType: ImportEntityType;
      columnMapping: Record<string, string>;
      sourcePlatform?: string;
    }) => importExportApi.createTemplate(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: importExportKeys.templates() });
    },
  });

  const updateTemplate = useMutation({
    mutationFn: ({
      templateId,
      data,
    }: {
      templateId: string;
      data: { name?: string; columnMapping?: Record<string, string>; isDefault?: boolean };
    }) => importExportApi.updateTemplate(templateId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: importExportKeys.templates() });
    },
  });

  const deleteTemplate = useMutation({
    mutationFn: (templateId: string) => importExportApi.deleteTemplate(templateId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: importExportKeys.templates() });
    },
  });

  return {
    upload,
    applyMapping,
    execute,
    analyze,
    undo,
    exportData,
    createTemplate,
    updateTemplate,
    deleteTemplate,
  };
}
