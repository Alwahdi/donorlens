import { useQuery } from '@tanstack/react-query';
import { aiIntelligenceApi } from '../api/ai-intelligence';

export const aiIntelligenceKeys = {
  briefing: () => ['ai-briefing'] as const,
  donorInsights: (donorId: string) => ['ai-insights', 'donor', donorId] as const,
  campaignInsights: (campaignId: string) => ['ai-insights', 'campaign', campaignId] as const,
  segmentSuggestions: () => ['ai-suggest', 'segments'] as const,
  emailSuggestions: (campaignId?: string) => ['ai-suggest', 'email', campaignId] as const,
  campaignGoalSuggestion: () => ['ai-suggest', 'campaign-goal'] as const,
  preferences: () => ['ai-preferences'] as const,
};

export function useAIBriefingQuery() {
  return useQuery({
    queryKey: aiIntelligenceKeys.briefing(),
    queryFn: () => aiIntelligenceApi.getBriefing(),
    staleTime: 5 * 60_000,
  });
}

export function useDonorInsightsQuery(donorId: string) {
  return useQuery({
    queryKey: aiIntelligenceKeys.donorInsights(donorId),
    queryFn: () => aiIntelligenceApi.getDonorInsights(donorId),
    enabled: !!donorId,
    staleTime: 3 * 60_000,
  });
}

export function useCampaignInsightsQuery(campaignId: string) {
  return useQuery({
    queryKey: aiIntelligenceKeys.campaignInsights(campaignId),
    queryFn: () => aiIntelligenceApi.getCampaignInsights(campaignId),
    enabled: !!campaignId,
    staleTime: 3 * 60_000,
  });
}

export function useSegmentSuggestionsQuery() {
  return useQuery({
    queryKey: aiIntelligenceKeys.segmentSuggestions(),
    queryFn: () => aiIntelligenceApi.getSegmentSuggestions(),
    staleTime: 10 * 60_000,
  });
}

export function useEmailSuggestionsQuery(campaignId?: string) {
  return useQuery({
    queryKey: aiIntelligenceKeys.emailSuggestions(campaignId),
    queryFn: () => aiIntelligenceApi.getEmailSuggestions(campaignId),
    staleTime: 10 * 60_000,
  });
}

export function useCampaignGoalSuggestionQuery() {
  return useQuery({
    queryKey: aiIntelligenceKeys.campaignGoalSuggestion(),
    queryFn: () => aiIntelligenceApi.getCampaignGoalSuggestion(),
    staleTime: 10 * 60_000,
  });
}

export function useAIPreferencesQuery() {
  return useQuery({
    queryKey: aiIntelligenceKeys.preferences(),
    queryFn: () => aiIntelligenceApi.getPreferences(),
    staleTime: 60_000,
  });
}
