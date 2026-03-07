import { useMutation, useQueryClient } from '@tanstack/react-query';
import { invitationApi } from '../api/invitations';
import { invitationKeys } from './useInvitationQuery';
import type { SendInvitationsInput, RsvpResponse } from '../types/invitations';

export function useInvitationMutations() {
  const queryClient = useQueryClient();

  const invalidate = (eventId: string) => {
    queryClient.invalidateQueries({ queryKey: invitationKeys.lists() });
    queryClient.invalidateQueries({ queryKey: invitationKeys.stats(eventId) });
    queryClient.invalidateQueries({ queryKey: ['events', 'stats', eventId] });
  };

  const send = useMutation({
    mutationFn: ({ eventId, data }: { eventId: string; data: SendInvitationsInput }) =>
      invitationApi.send(eventId, data),
    onSuccess: (_, vars) => invalidate(vars.eventId),
  });

  const resend = useMutation({
    mutationFn: ({ eventId, invitationIds }: { eventId: string; invitationIds?: string[] }) =>
      invitationApi.resend(eventId, invitationIds),
    onSuccess: (_, vars) => invalidate(vars.eventId),
  });

  const respond = useMutation({
    mutationFn: ({ token, data }: { token: string; data: RsvpResponse }) =>
      invitationApi.respondByToken(token, data),
  });

  return { send, resend, respond };
}
