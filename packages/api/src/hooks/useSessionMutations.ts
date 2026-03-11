import { useMutation, useQueryClient } from '@tanstack/react-query';
import { sessionApi } from '../api/sessions';
import { sessionKeys } from './useSessionQuery';

export function useSessionMutations() {
  const qc = useQueryClient();

  const revoke = useMutation({
    mutationFn: (sessionId: string) => sessionApi.revoke(sessionId),
    onSuccess: () => qc.invalidateQueries({ queryKey: sessionKeys.all }),
  });

  const revokeOthers = useMutation({
    mutationFn: (currentSessionId?: string) => sessionApi.revokeOthers(currentSessionId),
    onSuccess: () => qc.invalidateQueries({ queryKey: sessionKeys.all }),
  });

  return { revoke, revokeOthers };
}
