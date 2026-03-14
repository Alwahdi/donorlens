'use client';

import { useState, useMemo, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  useTaskListQuery,
  useTaskMutations,
  taskKeys,
  type Task,
  type TaskStatus,
  type TaskPriority,
} from '@dl/api';

export interface KanbanFilters {
  search: string;
  priority: TaskPriority | 'all';
  assignedTo: string | 'all';
  dueAfter: string;
  dueBefore: string;
}

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

const STATUSES: TaskStatus[] = ['open', 'in_progress', 'completed', 'canceled'];

const DEFAULT_FILTERS: KanbanFilters = {
  search: '',
  priority: 'all',
  assignedTo: 'all',
  dueAfter: '',
  dueBefore: '',
};

function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    const pw = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
    if (pw !== 0) return pw;

    if (a.dueDate && b.dueDate)
      return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
    if (a.dueDate) return -1;
    if (b.dueDate) return 1;

    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export function useKanbanState() {
  const [filters, setFilters] = useState<KanbanFilters>(DEFAULT_FILTERS);
  const queryClient = useQueryClient();
  const { data: tasks = [], isLoading } = useTaskListQuery({ limit: 100 });
  const { update } = useTaskMutations();

  const filteredTasks = useMemo(() => {
    let result = tasks;

    if (filters.search) {
      const q = filters.search.toLowerCase();
      result = result.filter((t) => t.title.toLowerCase().includes(q));
    }
    if (filters.priority !== 'all') {
      result = result.filter((t) => t.priority === filters.priority);
    }
    if (filters.assignedTo !== 'all') {
      result = result.filter((t) => t.assignedTo === filters.assignedTo);
    }
    if (filters.dueAfter) {
      result = result.filter((t) => t.dueDate && t.dueDate >= filters.dueAfter);
    }
    if (filters.dueBefore) {
      result = result.filter((t) => t.dueDate && t.dueDate <= filters.dueBefore);
    }

    return result;
  }, [tasks, filters]);

  const columns = useMemo(() => {
    const grouped: Record<TaskStatus, Task[]> = {
      open: [],
      in_progress: [],
      completed: [],
      canceled: [],
    };
    for (const task of filteredTasks) {
      if (task.status in grouped) grouped[task.status].push(task);
    }
    for (const status of STATUSES) {
      grouped[status] = sortTasks(grouped[status]);
    }
    return grouped;
  }, [filteredTasks]);

  const counts = useMemo(() => {
    const c = { open: 0, in_progress: 0, completed: 0, canceled: 0, overdue: 0 };
    const now = new Date();
    for (const t of tasks) {
      if (t.status in c) c[t.status as keyof typeof c]++;
      if (
        t.dueDate &&
        new Date(t.dueDate) < now &&
        t.status !== 'completed' &&
        t.status !== 'canceled'
      ) {
        c.overdue++;
      }
    }
    return c;
  }, [tasks]);

  const assignees = useMemo(() => {
    const set = new Set<string>();
    for (const t of tasks) {
      if (t.assignedTo) set.add(t.assignedTo);
    }
    return Array.from(set);
  }, [tasks]);

  const moveTask = useCallback(
    async (taskId: string, newStatus: TaskStatus) => {
      const task = tasks.find((t) => t.id === taskId);
      if (!task || task.status === newStatus) return;

      const listQueryKey = taskKeys.lists();
      const previousData = queryClient.getQueriesData<Task[]>({ queryKey: listQueryKey });

      await queryClient.cancelQueries({ queryKey: listQueryKey });

      queryClient.setQueriesData<Task[]>({ queryKey: listQueryKey }, (old) =>
        old?.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t))
      );

      try {
        await update.mutateAsync({ id: taskId, data: { status: newStatus } });
        if (newStatus === 'completed') {
          toast.success(`"${task.title}" completed`);
        }
      } catch {
        for (const [key, data] of previousData) {
          queryClient.setQueryData(key, data);
        }
        toast.error('Failed to update task status');
      }
    },
    [tasks, queryClient, update]
  );

  const resetFilters = useCallback(() => setFilters(DEFAULT_FILTERS), []);

  const hasActiveFilters =
    filters.search !== '' ||
    filters.priority !== 'all' ||
    filters.assignedTo !== 'all' ||
    filters.dueAfter !== '' ||
    filters.dueBefore !== '';

  return {
    columns,
    counts,
    assignees,
    moveTask,
    filters,
    setFilters,
    resetFilters,
    hasActiveFilters,
    isLoading,
    allTasks: tasks,
  };
}
