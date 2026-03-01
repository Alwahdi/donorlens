import { useQuery } from '@tanstack/react-query';
import { taskApi } from '../api/tasks';
import type { Task, TaskListFilters } from '../types/tasks';

export const taskKeys = {
  all: ['tasks'] as const,
  lists: () => [...taskKeys.all, 'list'] as const,
  list: (filters: TaskListFilters) => [...taskKeys.lists(), filters] as const,
  details: () => [...taskKeys.all, 'detail'] as const,
  detail: (id: string) => [...taskKeys.details(), id] as const,
  contactTasks: (contactId: string) => [...taskKeys.all, 'contact', contactId] as const,
};

export function useTaskListQuery(filters: TaskListFilters = {}) {
  return useQuery<Task[]>({
    queryKey: taskKeys.list(filters),
    queryFn: () => taskApi.list(filters),
    staleTime: 60_000,
  });
}

export function useTaskQuery(id: string) {
  return useQuery<Task>({
    queryKey: taskKeys.detail(id),
    queryFn: () => taskApi.getById(id),
    enabled: !!id,
    staleTime: 60_000,
  });
}

export function useContactTasksQuery(contactId: string, filters: TaskListFilters = {}) {
  return useQuery<Task[]>({
    queryKey: [...taskKeys.contactTasks(contactId), filters],
    queryFn: () => taskApi.listByContact(contactId, filters),
    enabled: !!contactId,
    staleTime: 60_000,
  });
}
