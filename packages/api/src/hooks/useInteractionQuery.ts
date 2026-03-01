import { useQuery } from '@tanstack/react-query';
import { interactionApi } from '../api/interactions';
import type { Interaction, InteractionListFilters } from '../types/interactions';

export const interactionKeys = {
  all: ['interactions'] as const,
  lists: () => [...interactionKeys.all, 'list'] as const,
  list: (contactId: string, filters: InteractionListFilters) =>
    [...interactionKeys.lists(), contactId, filters] as const,
};

export function useInteractionListQuery(
  contactId: string | undefined,
  filters: InteractionListFilters = {}
) {
  return useQuery<Interaction[]>({
    queryKey: interactionKeys.list(contactId!, filters),
    queryFn: () => interactionApi.list(contactId!, filters),
    enabled: !!contactId,
    staleTime: 30 * 1000,
  });
}
