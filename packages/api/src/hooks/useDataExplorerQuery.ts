import { useQuery } from '@tanstack/react-query';
import { dataExplorerApi } from '../api/data-explorer';

export const dataExplorerKeys = {
  saved: () => ['data-explorer', 'saved'] as const,
};

export function useSavedQueriesQuery() {
  return useQuery({
    queryKey: dataExplorerKeys.saved(),
    queryFn: () => dataExplorerApi.listSaved(),
    staleTime: 30_000,
  });
}
