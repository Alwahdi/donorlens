import { useQuery } from '@tanstack/react-query';
import { savedViewApi } from '../api/saved-views';

export const savedViewKeys = {
  all: ['saved-views'] as const,
  byModule: (module: string) => [...savedViewKeys.all, module] as const,
};

export function useSavedViewsQuery(module: string) {
  return useQuery({
    queryKey: savedViewKeys.byModule(module),
    queryFn: () => savedViewApi.list(module),
    staleTime: 30_000,
  });
}
