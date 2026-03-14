'use client';

import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useTaskMutations, taskKeys, type Task, type UpdateTaskInput } from '@dl/api';

export function useInlineTaskUpdate() {
  const queryClient = useQueryClient();
  const { update } = useTaskMutations();

  const inlineUpdate = useCallback(
    async (taskId: string, data: UpdateTaskInput) => {
      const listQueryKey = taskKeys.lists();
      const previousData = queryClient.getQueriesData<Task[]>({ queryKey: listQueryKey });

      await queryClient.cancelQueries({ queryKey: listQueryKey });

      queryClient.setQueriesData<Task[]>({ queryKey: listQueryKey }, (old) =>
        old?.map((t) =>
          t.id === taskId ? { ...t, ...data, updatedAt: new Date().toISOString() } : t
        )
      );

      try {
        await update.mutateAsync({ id: taskId, data });
      } catch {
        for (const [key, d] of previousData) {
          queryClient.setQueryData(key, d);
        }
        toast.error('Failed to update task');
      }
    },
    [queryClient, update]
  );

  return { inlineUpdate };
}
