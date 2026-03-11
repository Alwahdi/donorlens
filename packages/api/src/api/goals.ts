import { apiClient } from '../client';
import type {
  FundraisingGoal,
  GoalWithSnapshot,
  GoalSnapshot,
  CreateGoalInput,
  UpdateGoalInput,
  WhatIfInput,
  WhatIfResult,
  GoalStatus,
} from '../types/goals';

export const goalApi = {
  list: (status?: GoalStatus) =>
    apiClient.get<FundraisingGoal[]>(`/api/ai/goals${status ? `?status=${status}` : ''}`),

  getById: (id: string) => apiClient.get<GoalWithSnapshot>(`/api/ai/goals/${id}`),

  create: (data: CreateGoalInput) => apiClient.post<FundraisingGoal>('/api/ai/goals', data),

  update: (id: string, data: UpdateGoalInput) =>
    apiClient.put<FundraisingGoal>(`/api/ai/goals/${id}`, data),

  delete: (id: string) => apiClient.delete(`/api/ai/goals/${id}`),

  getSnapshots: (id: string, days?: number) =>
    apiClient.get<GoalSnapshot[]>(`/api/ai/goals/${id}/snapshots${days ? `?days=${days}` : ''}`),

  whatIf: (id: string, data: WhatIfInput) =>
    apiClient.post<WhatIfResult>(`/api/ai/goals/${id}/what-if`, data),
};
