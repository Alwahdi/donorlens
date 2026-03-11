import { apiClient } from '../client';
import type { ActiveSession, ActiveSessionRecord } from '../types/sessions';
import { mapActiveSession } from '../types/sessions';

const BASE = '/api/sessions';

export const sessionApi = {
  async list(): Promise<ActiveSession[]> {
    const records = await apiClient.get<ActiveSessionRecord[]>(BASE);
    return Array.isArray(records) ? records.map(mapActiveSession) : [];
  },

  async revoke(sessionId: string): Promise<{ revoked: boolean }> {
    return apiClient.delete<{ revoked: boolean }>(`${BASE}/${sessionId}`);
  },

  async revokeOthers(currentSessionId?: string): Promise<{ revokedCount: number }> {
    return apiClient.post<{ revokedCount: number }>(`${BASE}/revoke-others`, {
      currentSessionId,
    });
  },
};
