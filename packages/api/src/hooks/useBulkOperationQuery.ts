import { useQuery } from '@tanstack/react-query';
import { bulkOperationsApi, type BulkOperation } from '../api/bulk-operations';

export function useBulkOperationsQuery() {
  return useQuery<BulkOperation[]>({
    queryKey: ['bulk-operations'],
    queryFn: () => bulkOperationsApi.listOperations(),
    staleTime: 10_000,
  });
}

export function useBulkOperationQuery(id: string) {
  return useQuery<BulkOperation>({
    queryKey: ['bulk-operations', id],
    queryFn: () => bulkOperationsApi.getOperation(id),
    enabled: !!id,
    refetchInterval: (query) => {
      const data = query.state.data;
      return data && (data.status === 'completed' || data.status === 'failed') ? false : 2000;
    },
  });
}
