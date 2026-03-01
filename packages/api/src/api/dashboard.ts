import { apiClient } from '../client';
import type { DashboardStats } from '../types/dashboard';

export const dashboardApi = {
  getStats: (params?: { from?: string; to?: string }): Promise<DashboardStats> => {
    const searchParams = new URLSearchParams();
    if (params?.from) searchParams.set('from', params.from);
    if (params?.to) searchParams.set('to', params.to);
    const qs = searchParams.toString();
    return apiClient.get(`/api/dashboard/stats${qs ? `?${qs}` : ''}`);
  },
};
