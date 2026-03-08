import { useMutation, useQueryClient } from '@tanstack/react-query';
import { donorApi } from '../api/donor';
import { donorKeys } from './useDonorQuery';
import type { CreateDonorInput, UpdateDonorInput } from '../types/donors';

export function useDonorMutations() {
  const queryClient = useQueryClient();

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: donorKeys.all });
    queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
  }

  const create = useMutation({
    mutationFn: (data: CreateDonorInput) => donorApi.create(data),
    onSuccess: invalidate,
  });

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateDonorInput }) => donorApi.update(id, data),
    onSuccess: (_, vars) => {
      invalidate();
      queryClient.invalidateQueries({ queryKey: donorKeys.detail(vars.id) });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => donorApi.delete(id),
    onSuccess: invalidate,
  });

  return { create, update, remove };
}
