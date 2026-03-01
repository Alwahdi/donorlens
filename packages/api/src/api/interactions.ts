import { apiClient } from '../client';
import type {
  Interaction,
  CreateInteractionInput,
  InteractionListFilters,
} from '../types/interactions';

export const interactionApi = {
  async list(contactId: string, filters: InteractionListFilters = {}): Promise<Interaction[]> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.type) params.set('type', filters.type);
    const qs = params.toString();

    const data = await apiClient.get<Interaction[]>(
      `/api/contacts/${contactId}/interactions${qs ? `?${qs}` : ''}`
    );
    return Array.isArray(data) ? data : [];
  },

  create(contactId: string, data: CreateInteractionInput, idempotencyKey?: string): Promise<Interaction> {
    return apiClient.post<Interaction>(`/api/contacts/${contactId}/interactions`, data, {
      headers: { 'Idempotency-Key': idempotencyKey ?? crypto.randomUUID() },
    });
  },

  delete(contactId: string, interactionId: string): Promise<void> {
    return apiClient.delete<void>(
      `/api/contacts/${contactId}/interactions/${interactionId}`
    );
  },
};
