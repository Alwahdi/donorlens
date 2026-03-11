import { apiClient } from '../client';
import type { SSOConfig, SSOConfigInput, SSOTestResult } from '../types/sso';

export type { SSOConfig, SSOConfigInput, SSOTestResult };

export const ssoApi = {
  listConfigs: (): Promise<SSOConfig[]> => apiClient.get('/api/sso/config'),

  getConfig: (): Promise<SSOConfig | null> =>
    apiClient
      .get<SSOConfig[]>('/api/sso/config')
      .then((configs) =>
        Array.isArray(configs) ? (configs[0] ?? null) : (configs as unknown as SSOConfig)
      ),

  createConfig: (data: SSOConfigInput): Promise<SSOConfig> =>
    apiClient.post('/api/sso/config', data),

  updateConfig: (id: string, data: Partial<SSOConfigInput>): Promise<SSOConfig> =>
    apiClient.put(`/api/sso/config/${id}`, data),

  deleteConfig: (id?: string): Promise<{ deleted: boolean }> =>
    id ? apiClient.delete(`/api/sso/config/${id}`) : apiClient.delete('/api/sso/config'),

  testConnection: (id: string): Promise<SSOTestResult> =>
    apiClient.get(`/api/sso/config/${id}/test`),

  // Backward compat
  saveConfig: (data: SSOConfigInput): Promise<SSOConfig> => apiClient.put('/api/sso/config', data),
};
