import { useMutation, useQueryClient } from '@tanstack/react-query';
import { workflowApi } from '../api/workflows';
import type { CreateWorkflowInput, UpdateWorkflowInput } from '../types/workflows';

export function useWorkflowMutations() {
  const queryClient = useQueryClient();

  const invalidateList = () => queryClient.invalidateQueries({ queryKey: ['workflows', 'list'] });

  const invalidateWorkflow = (id: string) => {
    queryClient.invalidateQueries({ queryKey: ['workflows', 'detail', id] });
    queryClient.invalidateQueries({ queryKey: ['workflows', 'runs', id] });
  };

  const create = useMutation({
    mutationFn: (data: CreateWorkflowInput) => workflowApi.create(data),
    onSuccess: () => {
      invalidateList();
    },
  });

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateWorkflowInput }) =>
      workflowApi.update(id, data),
    onSuccess: (_, vars) => {
      invalidateList();
      invalidateWorkflow(vars.id);
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => workflowApi.delete(id),
    onSuccess: () => {
      invalidateList();
    },
  });

  const activate = useMutation({
    mutationFn: (id: string) => workflowApi.activate(id),
    onSuccess: (_, id) => {
      invalidateList();
      invalidateWorkflow(id);
    },
  });

  const pause = useMutation({
    mutationFn: (id: string) => workflowApi.pause(id),
    onSuccess: (_, id) => {
      invalidateList();
      invalidateWorkflow(id);
    },
  });

  const duplicate = useMutation({
    mutationFn: (id: string) => workflowApi.duplicate(id),
    onSuccess: () => {
      invalidateList();
    },
  });

  const trigger = useMutation({
    mutationFn: ({
      workflowId,
      contactId,
      contactIds,
    }: {
      workflowId: string;
      contactId: string;
      contactIds?: string[];
    }) => workflowApi.trigger(workflowId, contactId, contactIds),
    onSuccess: (_, vars) => {
      invalidateWorkflow(vars.workflowId);
    },
  });

  const cancelRun = useMutation({
    mutationFn: (runId: string) => workflowApi.cancelRun(runId),
    onSuccess: () => {
      invalidateList();
      queryClient.invalidateQueries({ queryKey: ['workflows', 'pending-runs'] });
    },
  });

  const approveRun = useMutation({
    mutationFn: (runId: string) => workflowApi.approveRun(runId),
    onSuccess: () => {
      invalidateList();
      queryClient.invalidateQueries({ queryKey: ['workflows', 'pending-runs'] });
    },
  });

  const rejectRun = useMutation({
    mutationFn: (runId: string) => workflowApi.rejectRun(runId),
    onSuccess: () => {
      invalidateList();
      queryClient.invalidateQueries({ queryKey: ['workflows', 'pending-runs'] });
    },
  });

  return {
    create,
    update,
    remove,
    activate,
    pause,
    duplicate,
    trigger,
    cancelRun,
    approveRun,
    rejectRun,
  };
}
