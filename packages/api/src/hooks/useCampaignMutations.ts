import { useMutation, useQueryClient } from '@tanstack/react-query';
import { campaignApi } from '../api/campaign';
import type { CreateCampaignInput, UpdateCampaignInput } from '../types/campaigns';

export function useCampaignMutations() {
  const queryClient = useQueryClient();

  const invalidateList = () => queryClient.invalidateQueries({ queryKey: ['campaigns', 'list'] });

  const create = useMutation({
    mutationFn: (data: CreateCampaignInput) => campaignApi.create(data),
    onSuccess: () => {
      invalidateList();
    },
  });

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateCampaignInput }) =>
      campaignApi.update(id, data),
    onSuccess: (_, vars) => {
      invalidateList();
      queryClient.invalidateQueries({ queryKey: ['campaigns', 'detail', vars.id] });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => campaignApi.delete(id),
    onSuccess: () => {
      invalidateList();
    },
  });

  const clone = useMutation({
    mutationFn: (id: string) => campaignApi.clone(id),
    onSuccess: () => {
      invalidateList();
    },
  });

  return { create, update, remove, clone };
}
