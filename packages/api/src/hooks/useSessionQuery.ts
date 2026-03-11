import { useQuery } from '@tanstack/react-query';
import { sessionApi } from '../api/sessions';
import type { ActiveSession } from '../types/sessions';

export const sessionKeys = {
  all: ['sessions'] as const,
  list: () => [...sessionKeys.all, 'list'] as const,
};

export function useSessionListQuery() {
  return useQuery<ActiveSession[]>({
    queryKey: sessionKeys.list(),
    queryFn: () => sessionApi.list(),
    staleTime: 30 * 1000,
  });
}
