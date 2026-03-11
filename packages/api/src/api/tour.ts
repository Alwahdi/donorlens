import { apiClient } from '../client';
import type {
  TourProgress,
  TourEvent,
  SetupChecklistItem,
  TourRecommendation,
  TourAnalytics,
  UpdateProgressInput,
  TrackEventInput,
  CompleteChecklistInput,
  TourTrack,
} from '../types/tour';

export const tourApi = {
  getProgress: (track: TourTrack = 'getting-started'): Promise<TourProgress> =>
    apiClient.get(`/api/tour/progress?track=${track}`),

  getAllProgress: (): Promise<TourProgress[]> => apiClient.get('/api/tour/progress/all'),

  updateProgress: (input: UpdateProgressInput): Promise<TourProgress> =>
    apiClient.put('/api/tour/progress', input),

  trackEvent: (input: TrackEventInput): Promise<TourEvent> =>
    apiClient.post('/api/tour/events', input),

  getRecommendation: (): Promise<TourRecommendation> => apiClient.get('/api/tour/recommendation'),

  getChecklist: (): Promise<SetupChecklistItem[]> => apiClient.get('/api/tour/checklist'),

  completeChecklistItem: (input: CompleteChecklistInput): Promise<SetupChecklistItem> =>
    apiClient.post('/api/tour/checklist', input),

  getAnalytics: (track: TourTrack = 'getting-started'): Promise<TourAnalytics> =>
    apiClient.get(`/api/tour/analytics?track=${track}`),
};
