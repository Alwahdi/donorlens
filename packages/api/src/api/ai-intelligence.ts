import { apiClient } from '../client';
import type {
  DailyBriefing,
  ContextualInsight,
  SmartSuggestion,
  OrgPreference,
} from '../types/ai-intelligence';

export const aiIntelligenceApi = {
  getBriefing: () => apiClient.get<DailyBriefing>('/api/ai/briefing'),
  getDonorInsights: (donorId: string) =>
    apiClient.get<ContextualInsight[]>(`/api/ai/insights/donor/${donorId}`),
  getCampaignInsights: (campaignId: string) =>
    apiClient.get<ContextualInsight[]>(`/api/ai/insights/campaign/${campaignId}`),
  getSegmentSuggestions: () => apiClient.get<SmartSuggestion[]>('/api/ai/suggest/segments'),
  getEmailSuggestions: (campaignId?: string) =>
    apiClient.get<SmartSuggestion[]>(
      `/api/ai/suggest/email${campaignId ? `?campaignId=${campaignId}` : ''}`
    ),
  getCampaignGoalSuggestion: () =>
    apiClient.get<SmartSuggestion | null>('/api/ai/suggest/campaign-goal'),
  getPreferences: () => apiClient.get<OrgPreference[]>('/api/ai/preferences'),
  updatePreference: (key: string, value: Record<string, any>) =>
    apiClient.put(`/api/ai/preferences/${key}`, { value }),
  deletePreference: (key: string) => apiClient.delete(`/api/ai/preferences/${key}`),
  learnPreferences: () => apiClient.post('/api/ai/preferences/learn'),
};
