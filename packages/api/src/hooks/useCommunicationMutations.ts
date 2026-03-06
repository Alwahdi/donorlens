import { useMutation, useQueryClient } from '@tanstack/react-query';
import { communicationApi } from '../api/communications';
import { emailCampaignKeys, templateKeys, suppressionKeys, preferencesKeys } from './useCommunicationQuery';
import type {
  CreateEmailCampaignInput,
  UpdateEmailCampaignInput,
  CreateEmailTemplateInput,
  UpdateEmailTemplateInput,
  CreateVariantInput,
} from '../types/communications';

export function useCommunicationMutations() {
  const queryClient = useQueryClient();

  const invalidateList = () =>
    queryClient.invalidateQueries({ queryKey: emailCampaignKeys.lists() });

  const invalidateCampaign = (id: string) => {
    queryClient.invalidateQueries({ queryKey: emailCampaignKeys.detail(id) });
    queryClient.invalidateQueries({ queryKey: emailCampaignKeys.stats(id) });
  };

  const invalidateTemplates = () =>
    queryClient.invalidateQueries({ queryKey: templateKeys.lists() });

  const invalidateSuppression = () => {
    queryClient.invalidateQueries({ queryKey: suppressionKeys.lists() });
    queryClient.invalidateQueries({ queryKey: suppressionKeys.stats() });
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

  // Templates
  const createTemplate = useMutation({
    mutationFn: (data: CreateEmailTemplateInput) => communicationApi.createTemplate(data),
    onSuccess: () => {
      invalidateTemplates();
    },
  });

  const updateTemplate = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateEmailTemplateInput }) =>
      communicationApi.updateTemplate(id, data),
    onSuccess: (_, vars) => {
      invalidateTemplates();
      queryClient.invalidateQueries({ queryKey: templateKeys.detail(vars.id) });
    },
  });

  const deleteTemplate = useMutation({
    mutationFn: (id: string) => communicationApi.deleteTemplate(id),
    onSuccess: () => {
      invalidateTemplates();
    },
  });

  // Campaign actions
  const cloneCampaign = useMutation({
    mutationFn: (id: string) => communicationApi.cloneCampaign(id),
    onSuccess: () => {
      invalidateList();
    },
  });

  const saveAsTemplate = useMutation({
    mutationFn: ({ id, data }: { id: string; data: { name: string; description?: string; category?: string } }) =>
      communicationApi.saveAsTemplate(id, data),
    onSuccess: () => {
      invalidateTemplates();
    },
  });

  const sendTestEmail = useMutation({
    mutationFn: ({ id, email }: { id: string; email: string }) =>
      communicationApi.sendTestEmail(id, email),
  });

  const validateCampaign = useMutation({
    mutationFn: (id: string) => communicationApi.validateCampaign(id),
  });

  // A/B Variants
  const createVariant = useMutation({
    mutationFn: ({ campaignId, data }: { campaignId: string; data: CreateVariantInput }) =>
      communicationApi.createVariant(campaignId, data),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: emailCampaignKeys.variants(vars.campaignId) });
      invalidateCampaign(vars.campaignId);
    },
  });

  const deleteVariant = useMutation({
    mutationFn: ({ campaignId, variantId }: { campaignId: string; variantId: string }) =>
      communicationApi.deleteVariant(campaignId, variantId),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: emailCampaignKeys.variants(vars.campaignId) });
      invalidateCampaign(vars.campaignId);
    },
  });

  const selectWinner = useMutation({
    mutationFn: ({ campaignId, variantId }: { campaignId: string; variantId: string }) =>
      communicationApi.selectWinner(campaignId, variantId),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: emailCampaignKeys.variants(vars.campaignId) });
      invalidateCampaign(vars.campaignId);
    },
  });

  // Suppression
  const suppressEmail = useMutation({
    mutationFn: (email: string) => communicationApi.suppressEmail(email),
    onSuccess: () => {
      invalidateSuppression();
    },
  });

  const unsuppressEmail = useMutation({
    mutationFn: (email: string) => communicationApi.unsuppressEmail(email),
    onSuccess: () => {
      invalidateSuppression();
    },
  });

  const bulkUnsuppress = useMutation({
    mutationFn: (emails: string[]) => communicationApi.bulkUnsuppress(emails),
    onSuccess: () => {
      invalidateSuppression();
    },
  });

  // Preferences
  const updatePreference = useMutation({
    mutationFn: ({ contactId, emailOptedOut }: { contactId: string; emailOptedOut: boolean }) =>
      communicationApi.updatePreference(contactId, emailOptedOut),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: preferencesKeys.lists() });
    },
  });

  return {
    createCampaign,
    updateCampaign,
    deleteCampaign,
    sendCampaign,
    createTemplate,
    updateTemplate,
    deleteTemplate,
    cloneCampaign,
    saveAsTemplate,
    sendTestEmail,
    validateCampaign,
    createVariant,
    deleteVariant,
    selectWinner,
    suppressEmail,
    unsuppressEmail,
    bulkUnsuppress,
    updatePreference,
  };
}
