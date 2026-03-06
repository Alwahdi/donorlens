import { useQuery } from '@tanstack/react-query';
import { communicationApi } from '../api/communications';
import type {
  EmailCampaign,
  EmailCampaignStats,
  EmailCampaignSend,
  EmailCampaignListFilters,
  EmailTemplate,
  EmailTemplateListFilters,
  CampaignVariant,
  CommunicationAnalytics,
  CampaignRecipient,
  SuppressionEntry,
  SuppressionStats,
} from '../types/communications';

export const emailCampaignKeys = {
  all: ['email-campaigns'] as const,
  lists: () => [...emailCampaignKeys.all, 'list'] as const,
  list: (filters: EmailCampaignListFilters) => [...emailCampaignKeys.lists(), filters] as const,
  details: () => [...emailCampaignKeys.all, 'detail'] as const,
  detail: (id: string) => [...emailCampaignKeys.details(), id] as const,
  stats: (id: string) => [...emailCampaignKeys.all, 'stats', id] as const,
  contactComms: (contactId: string) => ['contacts', contactId, 'communications'] as const,
  variants: (campaignId: string) => [...emailCampaignKeys.all, 'variants', campaignId] as const,
  recipients: (id: string, filters: Record<string, any>) => [...emailCampaignKeys.all, 'recipients', id, filters] as const,
};

export const templateKeys = {
  all: ['email-templates'] as const,
  lists: () => [...templateKeys.all, 'list'] as const,
  list: (filters: EmailTemplateListFilters) => [...templateKeys.lists(), filters] as const,
  details: () => [...templateKeys.all, 'detail'] as const,
  detail: (id: string) => [...templateKeys.details(), id] as const,
};

export const communicationAnalyticsKeys = {
  all: ['communication-analytics'] as const,
  analytics: (filters: Record<string, any>) => [...communicationAnalyticsKeys.all, filters] as const,
};

export const suppressionKeys = {
  all: ['suppression'] as const,
  lists: () => [...suppressionKeys.all, 'list'] as const,
  list: (filters: Record<string, any>) => [...suppressionKeys.lists(), filters] as const,
  stats: () => [...suppressionKeys.all, 'stats'] as const,
};

export const preferencesKeys = {
  all: ['communication-preferences'] as const,
  lists: () => [...preferencesKeys.all, 'list'] as const,
  list: (filters: Record<string, any>) => [...preferencesKeys.lists(), filters] as const,
};

export function useEmailCampaignListQuery(filters: EmailCampaignListFilters = {}) {
  return useQuery<EmailCampaign[]>({
    queryKey: emailCampaignKeys.list(filters),
    queryFn: () => communicationApi.listCampaigns(filters),
    staleTime: 60 * 1000,
  });
}

export function useEmailCampaignDetailQuery(id: string) {
  return useQuery<EmailCampaign>({
    queryKey: emailCampaignKeys.detail(id),
    queryFn: () => communicationApi.getCampaign(id),
    enabled: !!id,
    staleTime: 60 * 1000,
  });
}

export function useEmailCampaignStatsQuery(id: string) {
  return useQuery<EmailCampaignStats>({
    queryKey: emailCampaignKeys.stats(id),
    queryFn: () => communicationApi.getCampaignStats(id),
    enabled: !!id,
    staleTime: 30 * 1000,
  });
}

export function useContactCommunicationsQuery(contactId: string) {
  return useQuery<EmailCampaignSend[]>({
    queryKey: emailCampaignKeys.contactComms(contactId),
    queryFn: () => communicationApi.getContactCommunications(contactId),
    enabled: !!contactId,
    staleTime: 60 * 1000,
  });
}

export function useEmailTemplateListQuery(filters: EmailTemplateListFilters = {}) {
  return useQuery<EmailTemplate[]>({
    queryKey: templateKeys.list(filters),
    queryFn: () => communicationApi.listTemplates(filters),
    staleTime: 60 * 1000,
  });
}

export function useEmailTemplateDetailQuery(id: string) {
  return useQuery<EmailTemplate>({
    queryKey: templateKeys.detail(id),
    queryFn: () => communicationApi.getTemplate(id),
    enabled: !!id,
    staleTime: 60 * 1000,
  });
}

export function useEmailCampaignVariantsQuery(campaignId: string) {
  return useQuery<CampaignVariant[]>({
    queryKey: emailCampaignKeys.variants(campaignId),
    queryFn: () => communicationApi.getVariants(campaignId),
    enabled: !!campaignId,
    staleTime: 60 * 1000,
  });
}

export function useCommunicationAnalyticsQuery(filters: { from?: string; to?: string } = {}) {
  return useQuery<CommunicationAnalytics>({
    queryKey: communicationAnalyticsKeys.analytics(filters),
    queryFn: () => communicationApi.getAnalytics(filters),
    staleTime: 5 * 60 * 1000,
  });
}

export function useCampaignRecipientsQuery(campaignId: string, filters: { page?: number; limit?: number; status?: string } = {}) {
  return useQuery<{ data: CampaignRecipient[]; pagination: any }>({
    queryKey: emailCampaignKeys.recipients(campaignId, filters),
    queryFn: () => communicationApi.getCampaignRecipients(campaignId, filters),
    enabled: !!campaignId,
    staleTime: 30 * 1000,
  });
}

export function useSuppressionListQuery(filters: { page?: number; limit?: number; reason?: string } = {}) {
  return useQuery<{ data: SuppressionEntry[]; pagination: any }>({
    queryKey: suppressionKeys.list(filters),
    queryFn: () => communicationApi.listSuppression(filters),
    staleTime: 60 * 1000,
  });
}

export function useSuppressionStatsQuery() {
  return useQuery<SuppressionStats>({
    queryKey: suppressionKeys.stats(),
    queryFn: () => communicationApi.getSuppressionStats(),
    staleTime: 60 * 1000,
  });
}

export function usePreferencesListQuery(filters: { page?: number; limit?: number } = {}) {
  return useQuery<{ data: any[]; pagination: any }>({
    queryKey: preferencesKeys.list(filters),
    queryFn: () => communicationApi.listPreferences(filters),
    staleTime: 60 * 1000,
  });
}
