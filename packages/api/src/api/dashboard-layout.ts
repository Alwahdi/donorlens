import { apiClient } from '../client';
import type { DashboardLayout, SaveLayoutInput } from '../types/dashboard-layout';

export const dashboardLayoutApi = {
  getLayout: (): Promise<DashboardLayout> => apiClient.get('/api/dashboard/layout'),

  saveLayout: (input: SaveLayoutInput): Promise<DashboardLayout> =>
    apiClient.put('/api/dashboard/layout', input),

  resetLayout: (): Promise<DashboardLayout> =>
    apiClient.post('/api/dashboard/layout/reset', {}),
};
