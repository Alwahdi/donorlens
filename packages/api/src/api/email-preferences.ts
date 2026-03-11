import { apiClient, API_BASE_URL } from '../client.js';
import type {
  EmailSuppression,
  EmailPreference,
  UpdateEmailPreferenceInput,
  PublicEmailPreference,
  PublicUpdateEmailPreferenceInput,
} from '../types/email-preferences.js';

const BASE = '/api/email-preferences';

export const emailPreferencesApi = {
  listSuppressions(): Promise<EmailSuppression[]> {
    return apiClient.get<EmailSuppression[]>(`${BASE}/suppressions`);
  },

  removeSuppression(email: string): Promise<{ removed: boolean }> {
    return apiClient.delete<{ removed: boolean }>(
      `${BASE}/suppressions/${encodeURIComponent(email)}`
    );
  },

  getPreferences(email: string): Promise<EmailPreference & { token: string }> {
    return apiClient.get<EmailPreference & { token: string }>(
      `${BASE}/${encodeURIComponent(email)}`
    );
  },

  updatePreferences(email: string, data: UpdateEmailPreferenceInput): Promise<EmailPreference> {
    return apiClient.put<EmailPreference>(`${BASE}/${encodeURIComponent(email)}`, data);
  },
};

// Public (no auth) endpoints — token-based access
async function publicRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  if (!response.ok) {
    let error: any;
    try {
      error = await response.json();
    } catch {
      error = {};
    }
    const message =
      error?.error?.message || error?.error || `Request failed with status ${response.status}`;
    const err = new Error(typeof message === 'string' ? message : 'Request failed') as any;
    err.status = response.status;
    throw err;
  }

  const data = await response.json();
  if (data && typeof data === 'object' && 'data' in data) {
    return data.data as T;
  }
  return data;
}

export const publicEmailPreferencesApi = {
  getPreferences(token: string): Promise<PublicEmailPreference> {
    return publicRequest<PublicEmailPreference>(`/api/public/email-preferences/${token}`);
  },

  updatePreferences(
    token: string,
    data: PublicUpdateEmailPreferenceInput
  ): Promise<EmailPreference | { unsubscribed: boolean }> {
    return publicRequest<EmailPreference | { unsubscribed: boolean }>(
      `/api/public/email-preferences/${token}`,
      {
        method: 'PUT',
        body: JSON.stringify(data),
      }
    );
  },
};
