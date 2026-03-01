import { useMutation, useQueryClient } from '@tanstack/react-query';
import { interactionApi } from '../api/interactions';
import { interactionKeys } from './useInteractionQuery';
import type { CreateInteractionInput } from '../types/interactions';

export function useInteractionMutations(contactId: string) {
  const queryClient = useQueryClient();

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: interactionKeys.lists() });

  const create = useMutation({
    mutationFn: (data: CreateInteractionInput) => interactionApi.create(contactId, data),
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: (interactionId: string) => interactionApi.delete(contactId, interactionId),
    onSuccess: invalidate,
  });

  return { create, remove };
}
