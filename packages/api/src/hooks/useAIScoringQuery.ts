import { useQuery } from '@tanstack/react-query';
import { aiScoringApi, type DonorScore, type DonorScoreListParams } from '../api/ai-scoring';

export function useDonorScoreQuery(contactId: string | undefined) {
  return useQuery<DonorScore>({
    queryKey: ['ai-scoring', 'donor', contactId],
    queryFn: () => aiScoringApi.getDonorScore(contactId!),
    enabled: !!contactId,
    staleTime: 5 * 60 * 1000,
  });
}

export function useDonorScoresListQuery(params?: DonorScoreListParams) {
  return useQuery<DonorScore[]>({
    queryKey: ['ai-scoring', 'donors', params],
    queryFn: () => aiScoringApi.listDonorScores(params),
    staleTime: 5 * 60 * 1000,
  });
}
