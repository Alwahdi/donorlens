import { useMutation, useQueryClient } from '@tanstack/react-query';
import { tourApi } from '../api/tour';
import { tourKeys } from './useTourQuery';
import type {
  TourProgress,
  UpdateProgressInput,
  TrackEventInput,
  CompleteChecklistInput,
} from '../types/tour';

export function useTourMutations() {
  const qc = useQueryClient();

  const updateProgress = useMutation({
    mutationFn: (input: UpdateProgressInput) => tourApi.updateProgress(input),
    onMutate: async (input) => {
      await qc.cancelQueries({ queryKey: tourKeys.progress(input.track) });
      const previous = qc.getQueryData<TourProgress>(tourKeys.progress(input.track));
      if (previous) {
        qc.setQueryData<TourProgress>(tourKeys.progress(input.track), {
          ...previous,
          currentStep: input.currentStep,
          completedSteps: input.completedSteps ?? previous.completedSteps,
          skippedSteps: input.skippedSteps ?? previous.skippedSteps,
          status: input.status,
        });
      }
      return { previous };
    },
    onError: (_err, input, context) => {
      if (context?.previous) {
        qc.setQueryData(tourKeys.progress(input.track), context.previous);
      }
    },
    onSettled: (_data, _err, input) => {
      qc.invalidateQueries({ queryKey: tourKeys.progress(input.track) });
      qc.invalidateQueries({ queryKey: tourKeys.allProgress() });
    },
  });

  const trackEvent = useMutation({
    mutationFn: (input: TrackEventInput) => tourApi.trackEvent(input),
  });

  const completeChecklistItem = useMutation({
    mutationFn: (input: CompleteChecklistInput) => tourApi.completeChecklistItem(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: tourKeys.checklist() });
    },
  });

  return { updateProgress, trackEvent, completeChecklistItem };
}
