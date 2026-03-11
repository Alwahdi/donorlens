import { useQuery } from '@tanstack/react-query';
import { searchApi } from '../api/search';
import type { SearchParams } from '../types/search';

export function useSearchQuery(params: SearchParams | null) {
  return useQuery({
    queryKey: ['search', params?.q, params?.types, params?.limit],
    queryFn: () => searchApi.search(params!),
    enabled: !!params && params.q.length >= 2,
    staleTime: 10_000,
    placeholderData: (prev) => prev,
  });
}
