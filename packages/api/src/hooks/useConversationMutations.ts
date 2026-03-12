import { useMutation, useQueryClient } from '@tanstack/react-query';
import { aiConversationApi } from '../api/ai-conversations';

export function useConversationMutations() {
  const queryClient = useQueryClient();

  const invalidateList = () => {
    queryClient.invalidateQueries({ queryKey: ['ai-conversations', 'list'] });
  };

  const rename = useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) =>
      aiConversationApi.rename(id, title),
    onSuccess: invalidateList,
  });

  const archive = useMutation({
    mutationFn: (id: string) => aiConversationApi.archive(id),
    onSuccess: invalidateList,
  });

  const unarchive = useMutation({
    mutationFn: (id: string) => aiConversationApi.unarchive(id),
    onSuccess: invalidateList,
  });

  const remove = useMutation({
    mutationFn: (id: string) => aiConversationApi.delete(id),
    onSuccess: invalidateList,
  });

  return { rename, archive, unarchive, remove };
}
