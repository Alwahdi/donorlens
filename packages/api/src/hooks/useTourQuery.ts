import { useQuery } from '@tanstack/react-query';
import { tourApi } from '../api/tour';
import type { TourTrack } from '../types/tour';

export const tourKeys = {
  all: ['tour'] as const,
  progress: (track?: TourTrack) => [...tourKeys.all, 'progress', track ?? 'all'] as const,
  allProgress: () => [...tourKeys.all, 'progress', 'all'] as const,
  recommendation: () => [...tourKeys.all, 'recommendation'] as const,
  checklist: () => [...tourKeys.all, 'checklist'] as const,
  analytics: (track?: TourTrack) => [...tourKeys.all, 'analytics', track] as const,
};

export function useTourProgressQuery(track: TourTrack = 'getting-started') {
  return useQuery({
    queryKey: tourKeys.progress(track),
    queryFn: () => tourApi.getProgress(track),
    staleTime: 30_000,
  });
}

export function useAllTourProgressQuery() {
  return useQuery({
    queryKey: tourKeys.allProgress(),
    queryFn: () => tourApi.getAllProgress(),
    staleTime: 30_000,
  });
}

export function useTourRecommendationQuery(enabled = true) {
  return useQuery({
    queryKey: tourKeys.recommendation(),
    queryFn: () => tourApi.getRecommendation(),
    staleTime: 5 * 60_000,
    enabled,
  });
}

export function useTourChecklistQuery() {
  return useQuery({
    queryKey: tourKeys.checklist(),
    queryFn: () => tourApi.getChecklist(),
    staleTime: 30_000,
  });
}

export function useTourAnalyticsQuery(track: TourTrack = 'getting-started') {
  return useQuery({
    queryKey: tourKeys.analytics(track),
    queryFn: () => tourApi.getAnalytics(track),
    staleTime: 60_000,
  });
}
