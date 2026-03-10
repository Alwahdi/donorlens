import { useMutation, useQueryClient } from '@tanstack/react-query';
import { aiIntelligenceApi } from '../api/ai-intelligence';
import { aiIntelligenceKeys } from './useAIIntelligenceQuery';

export function useAIPreferenceMutations() {
  const qc = useQueryClient();

  const update = useMutation({
    mutationFn: ({ key, value }: { key: string; value: Record<string, any> }) =>
      aiIntelligenceApi.updatePreference(key, value),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: aiIntelligenceKeys.preferences() });
    },
  });

  const remove = useMutation({
    mutationFn: (key: string) => aiIntelligenceApi.deletePreference(key),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: aiIntelligenceKeys.preferences() });
    },
  });

  const learn = useMutation({
    mutationFn: () => aiIntelligenceApi.learnPreferences(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: aiIntelligenceKeys.preferences() });
    },
  });

  return { update, remove, learn };
}
