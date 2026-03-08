import { useMutation, useQueryClient } from '@tanstack/react-query';
import { campaignApi } from '../api/campaign';
import type {
  CreateCampaignInput,
  UpdateCampaignInput,
  CampaignBulkStatusChangeInput,
  CampaignSaveAsTemplateInput,
} from '../types/campaigns';

export function useCampaignMutations() {
  const queryClient = useQueryClient();

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['campaigns'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
  };

  const create = useMutation({
    mutationFn: (data: CreateCampaignInput) => campaignApi.create(data),
    onSuccess: invalidateAll,
  });

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateCampaignInput }) =>
      campaignApi.update(id, data),
    onSuccess: (_, vars) => {
      invalidateAll();
      queryClient.invalidateQueries({ queryKey: ['campaigns', 'detail', vars.id] });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => campaignApi.delete(id),
    onSuccess: invalidateAll,
  });

  const clone = useMutation({
    mutationFn: (id: string) => campaignApi.clone(id),
    onSuccess: invalidateAll,
  });

  const bulkStatusChange = useMutation({
    mutationFn: (data: CampaignBulkStatusChangeInput) => campaignApi.bulkStatusChange(data),
    onSuccess: invalidateAll,
  });

  const saveAsTemplate = useMutation({
    mutationFn: ({ id, data }: { id: string; data: CampaignSaveAsTemplateInput }) =>
      campaignApi.saveAsTemplate(id, data),
    onSuccess: invalidateAll,
  });

  const createFromTemplate = useMutation({
    mutationFn: ({ templateId, overrides }: { templateId: string; overrides: CreateCampaignInput }) =>
      campaignApi.createFromTemplate(templateId, overrides),
    onSuccess: invalidateAll,
  });

  const deleteTemplate = useMutation({
    mutationFn: (templateId: string) => campaignApi.deleteTemplate(templateId),
    onSuccess: invalidateAll,
  });

  return {
    create,
    update,
    remove,
    clone,
    bulkStatusChange,
    saveAsTemplate,
    createFromTemplate,
    deleteTemplate,
  };
}
