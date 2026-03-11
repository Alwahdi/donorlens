import { apiClient } from '../client';
import type { FullTextSearchResult, SearchParams } from '../types/search';

export const searchApi = {
  search: (params: SearchParams): Promise<FullTextSearchResult> => {
    const sp = new URLSearchParams();
    sp.set('q', params.q);
    if (params.types?.length) sp.set('types', params.types.join(','));
    if (params.limit) sp.set('limit', String(params.limit));
    return apiClient.get(`/api/search?${sp.toString()}`);
  },
};
