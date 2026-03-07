import { useQuery } from '@tanstack/react-query';
import { invitationApi } from '../api/invitations';
import type { EventInvitation, InvitationStats, InvitationWithEvent, InvitationListFilters } from '../types/invitations';

export const invitationKeys = {
  all: ['invitations'] as const,
  lists: () => [...invitationKeys.all, 'list'] as const,
  list: (eventId: string, filters: InvitationListFilters) => [...invitationKeys.lists(), eventId, filters] as const,
  stats: (eventId: string) => [...invitationKeys.all, 'stats', eventId] as const,
  token: (token: string) => [...invitationKeys.all, 'token', token] as const,
};

export function useInvitationListQuery(eventId: string, filters: InvitationListFilters = {}) {
  return useQuery<EventInvitation[]>({
    queryKey: invitationKeys.list(eventId, filters),
    queryFn: () => invitationApi.list(eventId, filters),
    staleTime: 30 * 1000,
  });
}

export function useInvitationStatsQuery(eventId: string) {
  return useQuery<InvitationStats>({
    queryKey: invitationKeys.stats(eventId),
    queryFn: () => invitationApi.stats(eventId),
    staleTime: 30 * 1000,
  });
}

export function useInvitationByTokenQuery(token: string) {
  return useQuery<InvitationWithEvent>({
    queryKey: invitationKeys.token(token),
    queryFn: () => invitationApi.getByToken(token),
    enabled: !!token,
    staleTime: 60 * 1000,
  });
}
