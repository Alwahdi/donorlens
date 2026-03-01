import { useMutation, useQueryClient } from '@tanstack/react-query';
import { donorApi } from '../api/donor';
import { donorKeys } from './useDonorQuery';
import type { CreateDonorInput, UpdateDonorInput } from '../types/donors';

export function useDonorMutations() {
  const queryClient = useQueryClient();

  const invalidateLists = () => queryClient.invalidateQueries({ queryKey: donorKeys.lists() });

  const create = useMutation({
    mutationFn: (data: CreateDonorInput) => donorApi.create(data),
    onSuccess: () => {
      invalidateLists();
    },
  });

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateDonorInput }) => donorApi.update(id, data),
    onSuccess: (_, vars) => {
      invalidateLists();
      queryClient.invalidateQueries({ queryKey: donorKeys.detail(vars.id) });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => donorApi.delete(id),
    onSuccess: () => {
      invalidateLists();
    },
  });

  return { create, update, remove };
}
