import { apiClient } from '../client';
import type { DataExplorerResult, SavedQuery, SaveQueryInput } from '../types/data-explorer';

export const dataExplorerApi = {
  query: (question: string) =>
    apiClient.post<DataExplorerResult>('/api/ai/data-explorer/query', { question }),

  save: (input: SaveQueryInput) => apiClient.post<SavedQuery>('/api/ai/data-explorer/save', input),

  listSaved: () => apiClient.get<SavedQuery[]>('/api/ai/data-explorer/saved'),

  deleteSaved: (id: string) => apiClient.delete(`/api/ai/data-explorer/saved/${id}`),
};
