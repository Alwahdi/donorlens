import { useQuery } from '@tanstack/react-query';
import { goalApi } from '../api/goals';
import type { FundraisingGoal, GoalWithSnapshot, GoalSnapshot, GoalStatus } from '../types/goals';

export const goalKeys = {
  all: ['goals'] as const,
  lists: () => [...goalKeys.all, 'list'] as const,
  list: (status?: GoalStatus) => [...goalKeys.lists(), status] as const,
  details: () => [...goalKeys.all, 'detail'] as const,
  detail: (id: string) => [...goalKeys.details(), id] as const,
  snapshots: (id: string, days?: number) => [...goalKeys.all, 'snapshots', id, days] as const,
};

export function useGoalListQuery(status?: GoalStatus) {
  return useQuery<FundraisingGoal[]>({
    queryKey: goalKeys.list(status),
    queryFn: () => goalApi.list(status),
    staleTime: 60_000,
  });
}

export function useGoalQuery(id: string) {
  return useQuery<GoalWithSnapshot>({
    queryKey: goalKeys.detail(id),
    queryFn: () => goalApi.getById(id),
    enabled: !!id,
    staleTime: 60_000,
  });
}

export function useGoalSnapshotsQuery(id: string, days?: number) {
  return useQuery<GoalSnapshot[]>({
    queryKey: goalKeys.snapshots(id, days),
    queryFn: () => goalApi.getSnapshots(id, days),
    enabled: !!id,
    staleTime: 120_000,
  });
}
