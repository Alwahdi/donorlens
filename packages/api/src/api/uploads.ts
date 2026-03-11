import { API_BASE_URL, ApiError } from '../client.js';
import type { Upload, UploadPurpose } from '../types/uploads.js';

function getCsrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)dl_csrf_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]!) : null;
}

export const uploadApi = {
  async upload(file: File, purpose?: UploadPurpose, entityId?: string): Promise<Upload> {
    const formData = new FormData();
    formData.append('file', file);
    if (purpose) formData.append('purpose', purpose);
    if (entityId) formData.append('entityId', entityId);

    const headers: Record<string, string> = {};
    const csrf = getCsrfToken();
    if (csrf) headers['x-csrf-token'] = csrf;

    const res = await fetch(`${API_BASE_URL}/api/uploads`, {
      method: 'POST',
      body: formData,
      credentials: 'include',
      headers,
    });

    if (!res.ok) {
      let error;
      try {
        error = await res.json();
      } catch {
        error = { message: 'Upload failed' };
      }
      throw new ApiError(
        error.error?.message || error.message || 'Upload failed',
        res.status,
        error.error?.code
      );
    }

    const json = await res.json();
    return json.data as Upload;
  },

  async delete(id: string): Promise<void> {
    const headers: Record<string, string> = {};
    const csrf = getCsrfToken();
    if (csrf) headers['x-csrf-token'] = csrf;

    const res = await fetch(`${API_BASE_URL}/api/uploads/${id}`, {
      method: 'DELETE',
      credentials: 'include',
      headers,
    });

    if (!res.ok && res.status !== 204) {
      throw new ApiError('Failed to delete upload', res.status);
    }
  },
};
