import { useQuery } from '@tanstack/react-query';
import { dashboardLayoutApi } from '../api/dashboard-layout';

export const dashboardLayoutKeys = {
  all: ['dashboard-layout'] as const,
  layout: () => [...dashboardLayoutKeys.all, 'current'] as const,
  templates: () => [...dashboardLayoutKeys.all, 'templates'] as const,
};

export function useDashboardLayoutQuery() {
  return useQuery({
    queryKey: dashboardLayoutKeys.layout(),
    queryFn: () => dashboardLayoutApi.getLayout(),
    staleTime: Infinity,
  });
}

export function useDashboardTemplatesQuery() {
  return useQuery({
    queryKey: dashboardLayoutKeys.templates(),
    queryFn: () => dashboardLayoutApi.listTemplates(),
    staleTime: 60 * 1000,
  });
}
