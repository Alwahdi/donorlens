import { z } from 'zod';
import { TOUR_TRACKS, TOUR_STATUSES, EVENT_TYPES, CHECKLIST_ITEMS } from './types.js';

export const getProgressSchema = z.object({
  track: z.enum(TOUR_TRACKS).default('getting-started'),
});

export const updateProgressSchema = z.object({
  track: z.enum(TOUR_TRACKS),
  currentStep: z.number().int().min(0).max(50),
  completedSteps: z.array(z.number().int().min(0)).max(50).optional(),
  skippedSteps: z.array(z.number().int().min(0)).max(50).optional(),
  status: z.enum(TOUR_STATUSES),
  device: z.string().max(100).optional(),
});

export const trackEventSchema = z.object({
  track: z.enum(TOUR_TRACKS),
  stepIndex: z.number().int().min(0).max(50).optional(),
  stepId: z.string().max(100).optional(),
  eventType: z.enum(EVENT_TYPES),
  metadata: z.record(z.unknown()).default({}),
  device: z.string().max(100).optional(),
});

export const completeChecklistSchema = z.object({
  itemKey: z.enum(CHECKLIST_ITEMS),
  metadata: z.record(z.unknown()).default({}),
});

export const tourAnalyticsSchema = z.object({
  track: z.enum(TOUR_TRACKS).default('getting-started'),
  from: z.string().optional(),
  to: z.string().optional(),
});
