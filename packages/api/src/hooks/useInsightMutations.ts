import { useMutation, useQueryClient } from '@tanstack/react-query';
import { insightApi } from '../api/insights';
import { insightKeys } from './useInsightQuery';

export function useInsightMutations() {
  const queryClient = useQueryClient();

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: insightKeys.all });
  };

  const markRead = useMutation({
    mutationFn: (id: string) => insightApi.markRead(id),
    onSuccess: () => {
      invalidateAll();
    },
  });

  const dismiss = useMutation({
    mutationFn: (id: string) => insightApi.dismiss(id),
    onSuccess: () => {
      invalidateAll();
    },
  });

  const generate = useMutation({
    mutationFn: () => insightApi.generate(),
    onSuccess: () => {
      invalidateAll();
    },
  });

  return { markRead, dismiss, generate };
}
