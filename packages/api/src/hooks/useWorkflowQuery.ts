import { useQuery } from '@tanstack/react-query';
import { workflowApi } from '../api/workflows';
import type {
  Workflow,
  WorkflowRun,
  WorkflowTemplate,
  WorkflowListFilters,
  WorkflowBatchStatus,
} from '../types/workflows';

export function useWorkflowListQuery(filters: WorkflowListFilters = {}) {
  return useQuery<Workflow[]>({
    queryKey: ['workflows', 'list', filters],
    queryFn: () => workflowApi.list(filters),
    staleTime: 60 * 1000,
  });
}

export function useWorkflowQuery(id: string) {
  return useQuery<Workflow>({
    queryKey: ['workflows', 'detail', id],
    queryFn: () => workflowApi.getById(id),
    enabled: !!id,
    staleTime: 60 * 1000,
  });
}

export function useWorkflowRunsQuery(
  workflowId: string,
  params: { page?: number; limit?: number } = {}
) {
  return useQuery<WorkflowRun[]>({
    queryKey: ['workflows', 'runs', workflowId, params],
    queryFn: () => workflowApi.getRuns(workflowId, params),
    enabled: !!workflowId,
    staleTime: 30 * 1000,
  });
}

export function useWorkflowTemplatesQuery() {
  return useQuery<WorkflowTemplate[]>({
    queryKey: ['workflows', 'templates'],
    queryFn: () => workflowApi.getTemplates(),
    staleTime: 5 * 60 * 1000,
  });
}

export function usePendingRunsQuery() {
  return useQuery<WorkflowRun[]>({
    queryKey: ['workflows', 'pending-runs'],
    queryFn: () => workflowApi.listPendingRuns(),
    refetchInterval: 15000,
  });
}

export function useWorkflowBatchStatusQuery(batchId: string) {
  return useQuery<WorkflowBatchStatus>({
    queryKey: ['workflows', 'batch', batchId],
    queryFn: () => workflowApi.getBatchStatus(batchId),
    enabled: !!batchId,
    staleTime: 10 * 1000,
    refetchInterval: 15000,
  });
}
