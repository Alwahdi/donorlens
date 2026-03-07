import { useMutation, useQueryClient } from '@tanstack/react-query';
import { formApi } from '../api/forms.js';
import { formKeys } from './useFormQuery.js';
import type { CreateFormInput, UpdateFormInput } from '../types/forms.js';

export function useFormMutations() {
  const queryClient = useQueryClient();

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: formKeys.all });
  }

  const create = useMutation({
    mutationFn: (data: CreateFormInput) => formApi.create(data),
    onSuccess: invalidate,
  });

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateFormInput }) =>
      formApi.update(id, data),
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: (id: string) => formApi.delete(id),
    onSuccess: invalidate,
  });

  const clone = useMutation({
    mutationFn: (id: string) => formApi.clone(id),
    onSuccess: invalidate,
  });

  return { create, update, remove, clone };
}
