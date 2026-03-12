import { apiClient } from '../client';
import type { Conversation, ConversationMessage } from '../types/ai-conversations';

const BASE = '/api/ai/conversations';

export const aiConversationApi = {
  async list(options?: { archived?: boolean }): Promise<Conversation[]> {
    const params = new URLSearchParams();
    if (options?.archived !== undefined) params.set('archived', String(options.archived));
    const qs = params.toString();
    return apiClient.get<Conversation[]>(`${BASE}${qs ? `?${qs}` : ''}`);
  },

  async getMessages(conversationId: string): Promise<ConversationMessage[]> {
    return apiClient.get<ConversationMessage[]>(`${BASE}/${conversationId}/messages`);
  },

  rename(conversationId: string, title: string): Promise<Conversation> {
    return apiClient.patch<Conversation>(`${BASE}/${conversationId}`, { title });
  },

  archive(conversationId: string): Promise<Conversation> {
    return apiClient.post<Conversation>(`${BASE}/${conversationId}/archive`);
  },

  unarchive(conversationId: string): Promise<Conversation> {
    return apiClient.post<Conversation>(`${BASE}/${conversationId}/unarchive`);
  },

  delete(conversationId: string): Promise<void> {
    return apiClient.delete<void>(`${BASE}/${conversationId}`);
  },
};
