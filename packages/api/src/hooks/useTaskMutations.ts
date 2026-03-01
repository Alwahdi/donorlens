import { useMutation, useQueryClient } from '@tanstack/react-query';
import { taskApi } from '../api/tasks';
import { taskKeys } from './useTaskQuery';
import type { CreateTaskInput, UpdateTaskInput } from '../types/tasks';

export function useTaskMutations() {
  const queryClient = useQueryClient();

  const invalidateLists = () => {
    queryClient.invalidateQueries({ queryKey: taskKeys.lists() });
    queryClient.invalidateQueries({ queryKey: [...taskKeys.all, 'contact'] });
  };

  const invalidateTask = (id: string) => {
    queryClient.invalidateQueries({ queryKey: taskKeys.detail(id) });
  };

  const create = useMutation({
    mutationFn: (data: CreateTaskInput) => taskApi.create(data),
    onSuccess: () => {
      invalidateLists();
    },
  });

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateTaskInput }) => taskApi.update(id, data),
    onSuccess: (_, vars) => {
      invalidateLists();
      invalidateTask(vars.id);
    },
  });

  const complete = useMutation({
    mutationFn: (id: string) => taskApi.complete(id),
    onSuccess: (_, id) => {
      invalidateLists();
      invalidateTask(id);
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => taskApi.delete(id),
    onSuccess: () => {
      invalidateLists();
    },
  });

  return { create, update, complete, remove };
}
