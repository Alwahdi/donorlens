import { useQuery } from '@tanstack/react-query';
import { dashboardLayoutApi } from '../api/dashboard-layout';

export const dashboardLayoutKeys = {
  all: ['dashboard-layout'] as const,
  layout: () => [...dashboardLayoutKeys.all, 'current'] as const,
};

export function useDashboardLayoutQuery() {
  return useQuery({
    queryKey: dashboardLayoutKeys.layout(),
    queryFn: () => dashboardLayoutApi.getLayout(),
    staleTime: Infinity,
  });
}
