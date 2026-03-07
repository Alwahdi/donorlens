import { useMutation, useQueryClient } from '@tanstack/react-query';
import { dashboardLayoutApi } from '../api/dashboard-layout';
import { dashboardLayoutKeys } from './useDashboardLayoutQuery';
import type { DashboardLayout, SaveLayoutInput } from '../types/dashboard-layout';

export function useDashboardLayoutMutations() {
  const qc = useQueryClient();

  const save = useMutation({
    mutationFn: (input: SaveLayoutInput) => dashboardLayoutApi.saveLayout(input),
    onMutate: async (input) => {
      await qc.cancelQueries({ queryKey: dashboardLayoutKeys.layout() });
      const previous = qc.getQueryData<DashboardLayout>(dashboardLayoutKeys.layout());
      if (previous) {
        qc.setQueryData<DashboardLayout>(dashboardLayoutKeys.layout(), {
          ...previous,
          widgets: input.widgets,
          globalFilters: input.globalFilters,
          isDefault: false,
        });
      }
      return { previous };
    },
    onError: (_err, _input, context) => {
      if (context?.previous) {
        qc.setQueryData(dashboardLayoutKeys.layout(), context.previous);
      }
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: dashboardLayoutKeys.layout() });
    },
  });

  const reset = useMutation({
    mutationFn: () => dashboardLayoutApi.resetLayout(),
    onSuccess: (data) => {
      qc.setQueryData(dashboardLayoutKeys.layout(), data);
    },
  });

  const applyTemplate = useMutation({
    mutationFn: (templateId: string) => dashboardLayoutApi.applyTemplate(templateId),
    onSuccess: (data) => {
      qc.setQueryData(dashboardLayoutKeys.layout(), data);
    },
  });

  const saveAsTemplate = useMutation({
    mutationFn: (input: { name: string; description: string }) =>
      dashboardLayoutApi.saveAsTemplate(input.name, input.description),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: dashboardLayoutKeys.templates() });
    },
  });

  const deleteTemplate = useMutation({
    mutationFn: (name: string) => dashboardLayoutApi.deleteTemplate(name),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: dashboardLayoutKeys.templates() });
    },
  });

  return { save, reset, applyTemplate, saveAsTemplate, deleteTemplate };
}
