import { useMutation, useQueryClient } from '@tanstack/react-query';
import { communicationApi } from '../api/communications';
import { emailCampaignKeys } from './useCommunicationQuery';
import type { CreateEmailCampaignInput, UpdateEmailCampaignInput } from '../types/communications';

export function useCommunicationMutations() {
  const queryClient = useQueryClient();

  const invalidateList = () =>
    queryClient.invalidateQueries({ queryKey: emailCampaignKeys.lists() });

  const invalidateCampaign = (id: string) => {
    queryClient.invalidateQueries({ queryKey: emailCampaignKeys.detail(id) });
    queryClient.invalidateQueries({ queryKey: emailCampaignKeys.stats(id) });
  };

  const createCampaign = useMutation({
    mutationFn: (data: CreateEmailCampaignInput) => communicationApi.createCampaign(data),
    onSuccess: () => {
      invalidateList();
    },
  });

  const updateCampaign = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateEmailCampaignInput }) =>
      communicationApi.updateCampaign(id, data),
    onSuccess: (_, vars) => {
      invalidateList();
      invalidateCampaign(vars.id);
    },
  });

  const deleteCampaign = useMutation({
    mutationFn: (id: string) => communicationApi.deleteCampaign(id),
    onSuccess: () => {
      invalidateList();
    },
  });

  const sendCampaign = useMutation({
    mutationFn: (id: string) => communicationApi.sendCampaign(id),
    onSuccess: (_, id) => {
      invalidateList();
      invalidateCampaign(id);
    },
  });

  return { createCampaign, updateCampaign, deleteCampaign, sendCampaign };
}
