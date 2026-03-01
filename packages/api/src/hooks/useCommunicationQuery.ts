import { useQuery } from '@tanstack/react-query';
import { communicationApi } from '../api/communications';
import type {
  EmailCampaign,
  EmailCampaignStats,
  EmailCampaignSend,
  EmailCampaignListFilters,
} from '../types/communications';

export const emailCampaignKeys = {
  all: ['email-campaigns'] as const,
  lists: () => [...emailCampaignKeys.all, 'list'] as const,
  list: (filters: EmailCampaignListFilters) => [...emailCampaignKeys.lists(), filters] as const,
  details: () => [...emailCampaignKeys.all, 'detail'] as const,
  detail: (id: string) => [...emailCampaignKeys.details(), id] as const,
  stats: (id: string) => [...emailCampaignKeys.all, 'stats', id] as const,
  contactComms: (contactId: string) => ['contacts', contactId, 'communications'] as const,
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
