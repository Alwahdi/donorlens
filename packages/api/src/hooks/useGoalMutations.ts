import { useMutation, useQueryClient } from '@tanstack/react-query';
import { goalApi } from '../api/goals';
import { goalKeys } from './useGoalQuery';
import type { CreateGoalInput, UpdateGoalInput, WhatIfInput, WhatIfResult } from '../types/goals';

export function useGoalMutations() {
  const qc = useQueryClient();

  const create = useMutation({
    mutationFn: (data: CreateGoalInput) => goalApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: goalKeys.lists() });
    },
  });

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateGoalInput }) => goalApi.update(id, data),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: goalKeys.lists() });
      qc.invalidateQueries({ queryKey: goalKeys.detail(id) });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => goalApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: goalKeys.lists() });
    },
  });

  const whatIf = useMutation({
    mutationFn: ({ id, data }: { id: string; data: WhatIfInput }) => goalApi.whatIf(id, data),
  });

  return { create, update, remove, whatIf };
}
