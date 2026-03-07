import { apiClient } from '../client';
import type { DashboardLayout, SaveLayoutInput, DashboardTemplate } from '../types/dashboard-layout';

export const dashboardLayoutApi = {
  getLayout: (): Promise<DashboardLayout> => apiClient.get('/api/dashboard/layout'),

  saveLayout: (input: SaveLayoutInput): Promise<DashboardLayout> =>
    apiClient.put('/api/dashboard/layout', input),

  resetLayout: (): Promise<DashboardLayout> =>
    apiClient.post('/api/dashboard/layout/reset', {}),

  listTemplates: (): Promise<DashboardTemplate[]> =>
    apiClient.get('/api/dashboard/templates'),

  saveAsTemplate: (name: string, description: string): Promise<DashboardTemplate> =>
    apiClient.post('/api/dashboard/templates', { name, description }),

  applyTemplate: (templateId: string): Promise<DashboardLayout> =>
    apiClient.post(`/api/dashboard/templates/${templateId}/apply`, {}),

  deleteTemplate: (name: string): Promise<void> =>
    apiClient.delete(`/api/dashboard/templates/${encodeURIComponent(name)}`),
};
