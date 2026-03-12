import { useQuery } from '@tanstack/react-query';
import { aiConversationApi } from '../api/ai-conversations';
import type { Conversation, ConversationMessage } from '../types/ai-conversations';

export function useConversationListQuery(options?: { archived?: boolean }) {
  return useQuery<Conversation[]>({
    queryKey: ['ai-conversations', 'list', options],
    queryFn: () => aiConversationApi.list(options),
    staleTime: 60 * 1000,
  });
}

export function useConversationMessagesQuery(conversationId: string | undefined) {
  return useQuery<ConversationMessage[]>({
    queryKey: ['ai-conversations', 'messages', conversationId],
    queryFn: () => aiConversationApi.getMessages(conversationId!),
    enabled: !!conversationId,
    staleTime: 30 * 1000,
  });
}
