import { useMutation, useQueryClient } from '@tanstack/react-query';
import { savedViewApi } from '../api/saved-views';
import { savedViewKeys } from './useSavedViewQuery';
import type { SavedView, CreateViewInput, UpdateViewInput } from '../types/saved-views';

export function useSavedViewMutations(module: string) {
  const qc = useQueryClient();

  const create = useMutation({
    mutationFn: (input: CreateViewInput) => savedViewApi.create(input),
    onSuccess: (newView) => {
      qc.setQueryData<SavedView[]>(savedViewKeys.byModule(module), (old) =>
        old ? [...old, newView] : [newView]
      );
    },
  });

  const update = useMutation({
    mutationFn: ({ viewId, input }: { viewId: string; input: UpdateViewInput }) =>
      savedViewApi.update(viewId, input),
    onSuccess: (updated) => {
      qc.setQueryData<SavedView[]>(savedViewKeys.byModule(module), (old) =>
        old ? old.map((v) => (v.id === updated.id ? updated : v)) : [updated]
      );
    },
  });

  const remove = useMutation({
    mutationFn: (viewId: string) => savedViewApi.remove(viewId),
    onSuccess: (_data, viewId) => {
      qc.setQueryData<SavedView[]>(savedViewKeys.byModule(module), (old) =>
        old ? old.filter((v) => v.id !== viewId) : []
      );
    },
  });

  const reorder = useMutation({
    mutationFn: (viewIds: string[]) => savedViewApi.reorder(module, viewIds),
    onSuccess: (views) => {
      qc.setQueryData(savedViewKeys.byModule(module), views);
    },
  });

  return { create, update, remove, reorder };
}
