import { apiClient } from '../client';
import type { SavedView, CreateViewInput, UpdateViewInput } from '../types/saved-views';

export const savedViewApi = {
  list: (module: string): Promise<SavedView[]> =>
    apiClient.get(`/api/views?module=${encodeURIComponent(module)}`),

  create: (input: CreateViewInput): Promise<SavedView> => apiClient.post('/api/views', input),

  update: (viewId: string, input: UpdateViewInput): Promise<SavedView> =>
    apiClient.put(`/api/views/${viewId}`, input),

  remove: (viewId: string): Promise<void> => apiClient.delete(`/api/views/${viewId}`),

  reorder: (module: string, viewIds: string[]): Promise<SavedView[]> =>
    apiClient.post('/api/views/reorder', { module, viewIds }),
};
