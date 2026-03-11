import { useQuery } from '@tanstack/react-query';
import { apiKeyApi } from '../api/api-keys';

export const apiKeyKeys = {
  all: ['api-keys'] as const,
  list: () => [...apiKeyKeys.all, 'list'] as const,
};

export function useApiKeyListQuery() {
  return useQuery({
    queryKey: apiKeyKeys.list(),
    queryFn: () => apiKeyApi.list(),
    staleTime: 30_000,
  });
}
