import { apiClient } from '../client';
import type { ApiKey, CreateApiKeyInput, CreateApiKeyResult } from '../types/api-keys';

export const apiKeyApi = {
  list: (): Promise<ApiKey[]> => apiClient.get('/api/api-keys'),

  create: (input: CreateApiKeyInput): Promise<CreateApiKeyResult> =>
    apiClient.post('/api/api-keys', input),

  revoke: (id: string): Promise<ApiKey> => apiClient.delete(`/api/api-keys/${id}`),

  rotate: (id: string): Promise<CreateApiKeyResult> => apiClient.post(`/api/api-keys/${id}/rotate`),
};
