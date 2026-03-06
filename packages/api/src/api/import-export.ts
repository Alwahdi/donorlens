import { apiClient, API_BASE_URL } from '../client';
import type {
  ImportPreview,
  ImportResult,
  ImportJob,
  ApplyMappingInput,
  ApplyMappingResult,
  ExportInput,
  ImportEntityType,
  PlatformPreset,
  DataQualitySuggestion,
  SmartImportPreview,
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

  async upload(file: File, entityType?: ImportEntityType, presetId?: string): Promise<SmartImportPreview> {
    const formData = new FormData();
    formData.append('file', file);
    if (entityType) formData.append('entityType', entityType);
    if (presetId) formData.append('presetId', presetId);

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
    return apiClient.put<ApplyMappingResult & { availableFields?: any[] }>(`/api/import/${jobId}/mapping`, input);
  },

  async execute(jobId: string): Promise<ImportResult> {
    return apiClient.post<ImportResult>(`/api/import/${jobId}/execute`, {});
  },

  async getJob(jobId: string): Promise<ImportJob> {
    return apiClient.get<ImportJob>(`/api/import/${jobId}`);
  },

  async getHistory(page = 1, limit = 20): Promise<ImportJob[]> {
    const data = await apiClient.get<ImportJob[]>(`/api/import/history?page=${page}&limit=${limit}`);
    return Array.isArray(data) ? data : [];
  },

  async analyze(jobId: string): Promise<DataQualitySuggestion[]> {
    return apiClient.post<DataQualitySuggestion[]>(`/api/import/${jobId}/analyze`, {});
  },

  async undo(jobId: string): Promise<{ deletedCount: number }> {
    return apiClient.post<{ deletedCount: number }>(`/api/import/${jobId}/undo`, {});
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
