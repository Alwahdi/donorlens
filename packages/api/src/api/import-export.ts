import { apiClient, API_BASE_URL } from '../client';
import type {
  ImportPreview,
  ImportResult,
  ImportJob,
  ImportProgress,
  ApplyMappingInput,
  ApplyMappingResult,
  ExportInput,
  ExportColumn,
  ImportEntityType,
  PlatformPreset,
  MappingTemplate,
  DataQualitySuggestion,
  SmartImportPreview,
  FuzzyDedupConfig,
  FuzzyDedupResult,
  TransformRule,
  TransformPreviewResult,
} from '../types/import-export';

function getCsrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)dl_csrf_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]!) : null;
}

export const importExportApi = {
  async getPresets(): Promise<PlatformPreset[]> {
    return apiClient.get<PlatformPreset[]>('/api/import/presets');
  },

  async upload(
    file: File,
    entityType?: ImportEntityType,
    presetId?: string,
    sheetName?: string
  ): Promise<SmartImportPreview> {
    const formData = new FormData();
    formData.append('file', file);
    if (entityType) formData.append('entityType', entityType);
    if (presetId) formData.append('presetId', presetId);
    if (sheetName) formData.append('sheetName', sheetName);

    const headers: Record<string, string> = {};
    const csrf = getCsrfToken();
    if (csrf) headers['x-csrf-token'] = csrf;

    const response = await fetch(`${API_BASE_URL}/api/import/upload`, {
      method: 'POST',
      body: formData,
      credentials: 'include',
      headers,
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({ message: 'Upload failed' }));
      throw new Error(err.error?.message || err.message || 'Upload failed');
    }

    const json = await response.json();
    return json.data;
  },

  async applyMapping(
    jobId: string,
    input: ApplyMappingInput & { entityType?: ImportEntityType }
  ): Promise<ApplyMappingResult & { availableFields?: any[] }> {
    return apiClient.put<ApplyMappingResult & { availableFields?: any[] }>(
      `/api/import/${jobId}/mapping`,
      input
    );
  },

  async execute(jobId: string): Promise<ImportResult> {
    return apiClient.post<ImportResult>(`/api/import/${jobId}/execute`, {});
  },

  async getJob(jobId: string): Promise<ImportJob> {
    return apiClient.get<ImportJob>(`/api/import/${jobId}`);
  },

  async getHistory(page = 1, limit = 20): Promise<ImportJob[]> {
    const data = await apiClient.get<ImportJob[]>(
      `/api/import/history?page=${page}&limit=${limit}`
    );
    return Array.isArray(data) ? data : [];
  },

  async analyze(jobId: string): Promise<DataQualitySuggestion[]> {
    return apiClient.post<DataQualitySuggestion[]>(`/api/import/${jobId}/analyze`, {});
  },

  async undo(jobId: string): Promise<{ deletedCount: number }> {
    return apiClient.post<{ deletedCount: number }>(`/api/import/${jobId}/undo`, {});
  },

  async detectDuplicates(jobId: string, config: FuzzyDedupConfig): Promise<FuzzyDedupResult> {
    return apiClient.post<FuzzyDedupResult>(`/api/import/${jobId}/fuzzy-duplicates`, config);
  },

  async previewTransforms(
    jobId: string,
    transformRules: TransformRule[]
  ): Promise<TransformPreviewResult> {
    return apiClient.post<TransformPreviewResult>(`/api/import/${jobId}/transform-preview`, {
      transformRules,
    });
  },

  async getProgress(jobId: string): Promise<ImportProgress> {
    return apiClient.get<ImportProgress>(`/api/import/${jobId}/progress`);
  },

  // ─── Mapping Templates ───────────────────────────────────────────
  async listTemplates(entityType?: ImportEntityType): Promise<MappingTemplate[]> {
    const qs = entityType ? `?entityType=${entityType}` : '';
    return apiClient.get<MappingTemplate[]>(`/api/import/templates${qs}`);
  },

  async createTemplate(data: {
    name: string;
    entityType: ImportEntityType;
    columnMapping: Record<string, string>;
    sourcePlatform?: string;
  }): Promise<MappingTemplate> {
    return apiClient.post<MappingTemplate>('/api/import/templates', data);
  },

  async updateTemplate(
    templateId: string,
    data: { name?: string; columnMapping?: Record<string, string>; isDefault?: boolean }
  ): Promise<MappingTemplate> {
    return apiClient.put<MappingTemplate>(`/api/import/templates/${templateId}`, data);
  },

  async deleteTemplate(templateId: string): Promise<void> {
    await apiClient.delete(`/api/import/templates/${templateId}`);
  },

  // ─── Export Columns ───────────────────────────────────────────────
  async getExportColumns(entityType: ImportEntityType): Promise<ExportColumn[]> {
    return apiClient.get<ExportColumn[]>(`/api/export/columns?entityType=${entityType}`);
  },

  async downloadErrors(jobId: string): Promise<Blob> {
    const headers: Record<string, string> = {};
    const csrf = getCsrfToken();
    if (csrf) headers['x-csrf-token'] = csrf;

    const response = await fetch(`${API_BASE_URL}/api/import/${jobId}/errors/download`, {
      method: 'GET',
      credentials: 'include',
      headers,
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({ message: 'Download failed' }));
      throw new Error(err.error?.message || err.message || 'Download failed');
    }

    return response.blob();
  },

  async exportData(input: ExportInput): Promise<Blob> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const csrf = getCsrfToken();
    if (csrf) headers['x-csrf-token'] = csrf;

    const response = await fetch(`${API_BASE_URL}/api/export`, {
      method: 'POST',
      body: JSON.stringify(input),
      credentials: 'include',
      headers,
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({ message: 'Export failed' }));
      throw new Error(err.error?.message || err.message || 'Export failed');
    }

    return response.blob();
  },
};
