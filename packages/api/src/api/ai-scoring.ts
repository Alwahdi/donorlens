import { apiClient } from '../client.js';

export interface DonorScore {
  contactId: string;
  engagementScore: number;
  givingCapacity: number;
  churnRisk: number;
  upgradeLikelihood: number;
  lastCalculated: string;
}

export interface DonorScoreListParams {
  sortBy?: 'churn_risk' | 'giving_capacity' | 'upgrade_likelihood';
  order?: 'asc' | 'desc';
  limit?: number;
}

export const aiScoringApi = {
  getDonorScore(contactId: string): Promise<DonorScore> {
    return apiClient.get(`/api/ai/scores/donor/${contactId}`);
  },
  listDonorScores(params?: DonorScoreListParams): Promise<DonorScore[]> {
    const sp = new URLSearchParams();
    if (params?.sortBy) sp.set('sortBy', params.sortBy);
    if (params?.order) sp.set('order', params.order);
    if (params?.limit) sp.set('limit', String(params.limit));
    const qs = sp.toString();
    return apiClient.get(`/api/ai/scores/donors${qs ? `?${qs}` : ''}`);
  },
};
