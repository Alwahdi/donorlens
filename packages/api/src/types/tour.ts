export const TOUR_TRACKS = ['getting-started', 'admin-setup', 'power-user', 'whats-new'] as const;

export type TourTrack = (typeof TOUR_TRACKS)[number];

export const TOUR_STATUSES = ['not_started', 'in_progress', 'completed', 'dismissed'] as const;
export type TourStatus = (typeof TOUR_STATUSES)[number];

export const EVENT_TYPES = [
  'tour_started',
  'step_viewed',
  'step_completed',
  'step_skipped',
  'tour_completed',
  'tour_dismissed',
  'tour_restarted',
  'hotspot_clicked',
  'checklist_item_completed',
  'ai_suggestion_accepted',
  'ai_suggestion_dismissed',
] as const;

export type TourEventType = (typeof EVENT_TYPES)[number];

export const CHECKLIST_ITEMS = [
  'profile_complete',
  'donors_imported',
  'first_donation',
  'stripe_connected',
  'first_campaign',
  'first_email',
  'first_event',
  'team_invited',
  'branding_set',
  'first_report',
] as const;

export type ChecklistItemKey = (typeof CHECKLIST_ITEMS)[number];

export interface TourProgress {
  id: string;
  userId: string;
  organizationId: string;
  track: TourTrack;
  currentStep: number;
  completedSteps: number[];
  skippedSteps: number[];
  status: TourStatus;
  aiPlan: AIPlan | null;
  device: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AIPlan {
  stepOrder: string[];
  reasoning: string;
  suggestedActions: string[];
  contextSnapshot: Record<string, unknown>;
}

export interface TourEvent {
  id: string;
  userId: string;
  organizationId: string;
  track: string;
  stepIndex: number | null;
  stepId: string | null;
  eventType: TourEventType;
  metadata: Record<string, unknown>;
  device: string | null;
  createdAt: string;
}

export interface SetupChecklistItem {
  id: string;
  organizationId: string;
  itemKey: ChecklistItemKey;
  completed: boolean;
  completedBy: string | null;
  completedAt: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface TourRecommendation {
  track: TourTrack;
  stepOrder: string[];
  reasoning: string;
  suggestedActions: string[];
  greeting: string;
}

export interface TourAnalytics {
  totalUsers: number;
  completionRate: number;
  avgStepsCompleted: number;
  dropOffSteps: { stepId: string; dropOffCount: number }[];
  avgDuration: number;
}

export interface UpdateProgressInput {
  track: TourTrack;
  currentStep: number;
  completedSteps?: number[];
  skippedSteps?: number[];
  status: TourStatus;
  device?: string;
}

export interface TrackEventInput {
  track: TourTrack;
  stepIndex?: number;
  stepId?: string;
  eventType: TourEventType;
  metadata?: Record<string, unknown>;
  device?: string;
}

export interface CompleteChecklistInput {
  itemKey: ChecklistItemKey;
  metadata?: Record<string, unknown>;
}
