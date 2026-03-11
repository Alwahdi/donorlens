'use client';

import { createContext, useContext, useCallback, useState, useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/providers/AuthProvider';
import {
  useTourProgressQuery,
  useTourRecommendationQuery,
  useTourChecklistQuery,
  useTourMutations,
} from '@dl/api';
import type { TourTrack, TourProgress, TourRecommendation, SetupChecklistItem } from '@dl/api';
import { TOUR_DEFS, type TourStepDef } from './tours';

interface TourState {
  active: boolean;
  track: TourTrack;
  stepIndex: number;
  steps: TourStepDef[];
  progress: TourProgress | null;
  recommendation: TourRecommendation | null;
  checklist: SetupChecklistItem[];
  checklistOpen: boolean;
  isLoading: boolean;
}

interface TourActions {
  startTour: (track?: TourTrack) => void;
  nextStep: () => void;
  prevStep: () => void;
  skipStep: () => void;
  dismissTour: () => void;
  finishTour: () => void;
  restartTour: (track?: TourTrack) => void;
  toggleChecklist: () => void;
  completeChecklistItem: (key: string) => void;
}

type TourContextValue = TourState & TourActions;

const TourContext = createContext<TourContextValue | null>(null);

export function useTour() {
  const ctx = useContext(TourContext);
  if (!ctx) throw new Error('useTour must be used within TourProvider');
  return ctx;
}

export function TourProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const router = useRouter();

  const [active, setActive] = useState(false);
  const [track, setTrack] = useState<TourTrack>('getting-started');
  const [stepIndex, setStepIndex] = useState(0);
  const [checklistOpen, setChecklistOpen] = useState(false);
  const [autoShowDone, setAutoShowDone] = useState(false);

  const { data: progress, isLoading: progressLoading } = useTourProgressQuery(track);
  const { data: recommendation } = useTourRecommendationQuery(!!user);
  const { data: checklist = [] } = useTourChecklistQuery();
  const { updateProgress, trackEvent, completeChecklistItem: completeItem } = useTourMutations();

  const steps = TOUR_DEFS[track] ?? [];

  // Auto-show tour for first-time users
  useEffect(() => {
    if (!user || autoShowDone || progressLoading || !progress) return;
    setAutoShowDone(true);

    if (progress.status === 'not_started' && recommendation) {
      const timer = setTimeout(() => {
        setTrack(recommendation.track);
        setActive(true);
        trackEvent.mutate({
          track: recommendation.track,
          eventType: 'tour_started',
          metadata: { auto: true, greeting: recommendation.greeting },
        });
      }, 2500);
      return () => clearTimeout(timer);
    }
  }, [user, progress, recommendation, autoShowDone, progressLoading]);

  const navigateToStep = useCallback(
    (step: TourStepDef) => {
      if (step.route) {
        router.push(step.route);
      }
    },
    [router]
  );

  const startTour = useCallback(
    (t: TourTrack = 'getting-started') => {
      setTrack(t);
      setStepIndex(0);
      setActive(true);
      const s = TOUR_DEFS[t]?.[0];
      if (s) navigateToStep(s);

      updateProgress.mutate({
        track: t,
        currentStep: 0,
        status: 'in_progress',
        completedSteps: [],
        skippedSteps: [],
      });
      trackEvent.mutate({ track: t, eventType: 'tour_started', stepIndex: 0 });
    },
    [navigateToStep, updateProgress, trackEvent]
  );

  const nextStep = useCallback(() => {
    const currentStepDef = steps[stepIndex];
    if (currentStepDef) {
      trackEvent.mutate({
        track,
        stepIndex,
        stepId: currentStepDef.id,
        eventType: 'step_completed',
      });
    }

    if (stepIndex >= steps.length - 1) {
      finishTour();
      return;
    }

    const next = stepIndex + 1;
    setStepIndex(next);
    const nextStepDef = steps[next];
    if (nextStepDef) {
      navigateToStep(nextStepDef);
      trackEvent.mutate({
        track,
        stepIndex: next,
        stepId: nextStepDef.id,
        eventType: 'step_viewed',
      });
    }

    const completed = progress?.completedSteps ?? [];
    updateProgress.mutate({
      track,
      currentStep: next,
      status: 'in_progress',
      completedSteps: [...new Set([...completed, stepIndex])],
    });
  }, [stepIndex, steps, track, navigateToStep, updateProgress, trackEvent, progress]);

  const prevStep = useCallback(() => {
    if (stepIndex <= 0) return;
    const prev = stepIndex - 1;
    setStepIndex(prev);
    const prevStepDef = steps[prev];
    if (prevStepDef) navigateToStep(prevStepDef);
  }, [stepIndex, steps, navigateToStep]);

  const skipStep = useCallback(() => {
    const currentStepDef = steps[stepIndex];
    if (currentStepDef) {
      trackEvent.mutate({
        track,
        stepIndex,
        stepId: currentStepDef.id,
        eventType: 'step_skipped',
      });
    }

    const skipped = progress?.skippedSteps ?? [];
    if (stepIndex >= steps.length - 1) {
      finishTour();
      return;
    }

    const next = stepIndex + 1;
    setStepIndex(next);
    const nextStepDef = steps[next];
    if (nextStepDef) navigateToStep(nextStepDef);

    updateProgress.mutate({
      track,
      currentStep: next,
      status: 'in_progress',
      skippedSteps: [...new Set([...skipped, stepIndex])],
    });
  }, [stepIndex, steps, track, navigateToStep, updateProgress, trackEvent, progress]);

  const dismissTour = useCallback(() => {
    setActive(false);
    setStepIndex(0);
    updateProgress.mutate({ track, currentStep: stepIndex, status: 'dismissed' });
    trackEvent.mutate({ track, eventType: 'tour_dismissed', stepIndex });
  }, [track, stepIndex, updateProgress, trackEvent]);

  const finishTour = useCallback(() => {
    setActive(false);
    setStepIndex(0);
    const completed = progress?.completedSteps ?? [];
    updateProgress.mutate({
      track,
      currentStep: steps.length - 1,
      status: 'completed',
      completedSteps: [...new Set([...completed, stepIndex])],
    });
    trackEvent.mutate({ track, eventType: 'tour_completed', stepIndex });
  }, [track, stepIndex, steps, updateProgress, trackEvent, progress]);

  const restartTour = useCallback(
    (t?: TourTrack) => {
      trackEvent.mutate({ track: t ?? track, eventType: 'tour_restarted' });
      startTour(t ?? track);
    },
    [track, startTour, trackEvent]
  );

  const toggleChecklist = useCallback(() => {
    setChecklistOpen((p) => !p);
  }, []);

  const handleCompleteChecklist = useCallback(
    (key: string) => {
      completeItem.mutate({ itemKey: key as any });
      trackEvent.mutate({
        track,
        eventType: 'checklist_item_completed',
        metadata: { itemKey: key },
      });
    },
    [completeItem, trackEvent, track]
  );

  const value: TourContextValue = {
    active,
    track,
    stepIndex,
    steps,
    progress: progress ?? null,
    recommendation: recommendation ?? null,
    checklist,
    checklistOpen,
    isLoading: progressLoading,
    startTour,
    nextStep,
    prevStep,
    skipStep,
    dismissTour,
    finishTour,
    restartTour,
    toggleChecklist,
    completeChecklistItem: handleCompleteChecklist,
  };

  return <TourContext.Provider value={value}>{children}</TourContext.Provider>;
}
