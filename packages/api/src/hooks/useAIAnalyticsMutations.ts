import { useMutation, useQueryClient } from '@tanstack/react-query';
import { aiAnalyticsApi } from '../api/ai-analytics';
import { aiAnalyticsKeys } from './useAIAnalyticsQuery';
import type {
  SubmitFeedbackInput,
  CreateExperimentInput,
  UpdateExperimentInput,
} from '../types/ai-analytics';

export function useAIFeedbackMutation() {
  const qc = useQueryClient();

  const submit = useMutation({
    mutationFn: (input: SubmitFeedbackInput) => aiAnalyticsApi.submitFeedback(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: aiAnalyticsKeys.feedback() });
    },
  });

  const retract = useMutation({
    mutationFn: (feedbackId: string) => aiAnalyticsApi.retractFeedback(feedbackId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: aiAnalyticsKeys.feedback() });
    },
  });

  return { submit, retract };
}

export function useAIExperimentMutations() {
  const qc = useQueryClient();

  const create = useMutation({
    mutationFn: (input: CreateExperimentInput) => aiAnalyticsApi.createExperiment(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ai-experiments'] });
    },
  });

  const update = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateExperimentInput }) =>
      aiAnalyticsApi.updateExperiment(id, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ai-experiments'] });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => aiAnalyticsApi.deleteExperiment(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ai-experiments'] });
    },
  });

  return { create, update, remove };
}
