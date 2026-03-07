import { apiClient } from '../client';
import type {
  EventInvitation,
  InvitationStats,
  SendInvitationsInput,
  SendInvitationsResult,
  InvitationWithEvent,
  InvitationListFilters,
  RsvpResponse,
} from '../types/invitations';

export const invitationApi = {
  list(eventId: string, filters: InvitationListFilters = {}): Promise<EventInvitation[]> {
    const params = new URLSearchParams();
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    if (filters.status) params.set('status', filters.status);
    const qs = params.toString();
    return apiClient.get<EventInvitation[]>(`/api/events/${eventId}/invitations${qs ? `?${qs}` : ''}`);
  },

  stats(eventId: string): Promise<InvitationStats> {
    return apiClient.get<InvitationStats>(`/api/events/${eventId}/invitations/stats`);
  },

  send(eventId: string, data: SendInvitationsInput): Promise<SendInvitationsResult> {
    return apiClient.post<SendInvitationsResult>(`/api/events/${eventId}/invitations`, data, {
      headers: { 'Idempotency-Key': crypto.randomUUID() },
    });
  },

  resend(eventId: string, invitationIds?: string[]): Promise<{ resent: number }> {
    return apiClient.post<{ resent: number }>(`/api/events/${eventId}/invitations/resend`, {
      invitation_ids: invitationIds,
    });
  },

  getByToken(token: string): Promise<InvitationWithEvent> {
    return apiClient.get<InvitationWithEvent>(`/public/events/rsvp/${token}`);
  },

  respondByToken(token: string, data: RsvpResponse): Promise<EventInvitation> {
    return apiClient.post<EventInvitation>(`/public/events/rsvp/${token}`, data);
  },
};
