import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../repository.js', () => ({
  findProgress: vi.fn(),
  findAllProgress: vi.fn(),
  upsertProgress: vi.fn(),
  insertEvent: vi.fn(),
  findChecklistItems: vi.fn(),
  upsertChecklistItem: vi.fn(),
  getOrgContext: vi.fn(),
  getOrgTourAnalytics: vi.fn(),
}));

import * as repo from '../repository.js';
import {
  getProgress,
  getAllProgress,
  updateProgress,
  trackEvent,
  getChecklist,
  completeChecklistItem,
  getRecommendation,
  getAnalytics,
} from '../service.js';

const mockRepo = repo as unknown as Record<string, ReturnType<typeof vi.fn>>;

const USER_ID = 'user-1';
const ORG_ID = 'org-1';

const makeProgressRow = (overrides: Record<string, unknown> = {}) => ({
  id: 'prog-1',
  user_id: USER_ID,
  organization_id: ORG_ID,
  track: 'getting-started',
  current_step: 2,
  completed_steps: JSON.stringify([0, 1]),
  skipped_steps: '[]',
  status: 'in_progress',
  ai_plan: null,
  device: 'desktop',
  completed_at: null,
  created_at: '2026-01-01',
  updated_at: '2026-01-02',
  ...overrides,
});

describe('tour service', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('getProgress', () => {
    it('returns mapped progress when row exists', async () => {
      mockRepo.findProgress.mockResolvedValue(makeProgressRow());
      const result = await getProgress(USER_ID, ORG_ID, 'getting-started');
      expect(result.userId).toBe(USER_ID);
      expect(result.organizationId).toBe(ORG_ID);
      expect(result.currentStep).toBe(2);
      expect(result.completedSteps).toEqual([0, 1]);
      expect(result.status).toBe('in_progress');
    });

    it('returns default progress when no row found', async () => {
      mockRepo.findProgress.mockResolvedValue(null);
      const result = await getProgress(USER_ID, ORG_ID, 'getting-started');
      expect(result.id).toBe('default');
      expect(result.currentStep).toBe(0);
      expect(result.completedSteps).toEqual([]);
      expect(result.status).toBe('not_started');
    });

    it('handles camelCase row fields', async () => {
      mockRepo.findProgress.mockResolvedValue({
        id: 'prog-2',
        userId: USER_ID,
        organizationId: ORG_ID,
        track: 'power-user',
        currentStep: 1,
        completedSteps: [0],
        skippedSteps: [],
        status: 'in_progress',
        aiPlan: null,
        device: null,
        completedAt: null,
        createdAt: '2026-02-01',
        updatedAt: '2026-02-02',
      });
      const result = await getProgress(USER_ID, ORG_ID, 'power-user');
      expect(result.completedSteps).toEqual([0]);
      expect(result.track).toBe('power-user');
    });
  });

  describe('getAllProgress', () => {
    it('maps all rows', async () => {
      mockRepo.findAllProgress.mockResolvedValue([
        makeProgressRow({ track: 'getting-started' }),
        makeProgressRow({ track: 'power-user', id: 'prog-2' }),
      ]);
      const result = await getAllProgress(USER_ID, ORG_ID);
      expect(result).toHaveLength(2);
      expect(result[0].track).toBe('getting-started');
      expect(result[1].track).toBe('power-user');
    });

    it('returns empty array when no progress', async () => {
      mockRepo.findAllProgress.mockResolvedValue([]);
      const result = await getAllProgress(USER_ID, ORG_ID);
      expect(result).toEqual([]);
    });
  });

  describe('updateProgress', () => {
    it('upserts with provided steps', async () => {
      mockRepo.findProgress.mockResolvedValue(null);
      mockRepo.upsertProgress.mockResolvedValue(makeProgressRow({ current_step: 3 }));

      const result = await updateProgress(USER_ID, ORG_ID, {
        track: 'getting-started',
        currentStep: 3,
        completedSteps: [0, 1, 2],
        skippedSteps: [],
        status: 'in_progress',
      });

      expect(mockRepo.upsertProgress).toHaveBeenCalledWith(
        USER_ID,
        ORG_ID,
        'getting-started',
        expect.objectContaining({
          currentStep: 3,
          completedSteps: [0, 1, 2],
          skippedSteps: [],
          status: 'in_progress',
          aiPlan: null,
        })
      );
      expect(result.currentStep).toBe(3);
    });

    it('preserves existing steps when not provided', async () => {
      mockRepo.findProgress.mockResolvedValue(
        makeProgressRow({
          completed_steps: JSON.stringify([0, 1]),
          skipped_steps: JSON.stringify([2]),
        })
      );
      mockRepo.upsertProgress.mockResolvedValue(makeProgressRow());

      await updateProgress(USER_ID, ORG_ID, {
        track: 'getting-started',
        currentStep: 4,
        status: 'in_progress',
      });

      expect(mockRepo.upsertProgress).toHaveBeenCalledWith(
        USER_ID,
        ORG_ID,
        'getting-started',
        expect.objectContaining({
          completedSteps: [0, 1],
          skippedSteps: [2],
        })
      );
    });

    it('passes device when provided', async () => {
      mockRepo.findProgress.mockResolvedValue(null);
      mockRepo.upsertProgress.mockResolvedValue(makeProgressRow());

      await updateProgress(USER_ID, ORG_ID, {
        track: 'getting-started',
        currentStep: 0,
        status: 'in_progress',
        device: 'mobile',
      });

      expect(mockRepo.upsertProgress).toHaveBeenCalledWith(
        USER_ID,
        ORG_ID,
        'getting-started',
        expect.objectContaining({ device: 'mobile' })
      );
    });
  });

  describe('trackEvent', () => {
    it('inserts event and returns mapped result', async () => {
      const eventRow = {
        id: 'ev-1',
        user_id: USER_ID,
        organization_id: ORG_ID,
        track: 'getting-started',
        step_index: 2,
        step_id: 'donors',
        event_type: 'step_completed',
        metadata: {},
        device: 'desktop',
        created_at: '2026-03-01',
      };
      mockRepo.insertEvent.mockResolvedValue(eventRow);

      const result = await trackEvent(USER_ID, ORG_ID, {
        track: 'getting-started',
        stepIndex: 2,
        stepId: 'donors',
        eventType: 'step_completed',
        metadata: { duration: 5000 },
        device: 'desktop',
      });

      expect(result.eventType).toBe('step_completed');
      expect(result.stepId).toBe('donors');
      expect(mockRepo.insertEvent).toHaveBeenCalledWith(USER_ID, ORG_ID, expect.any(Object));
    });
  });

  describe('getChecklist', () => {
    it('maps checklist items', async () => {
      mockRepo.findChecklistItems.mockResolvedValue([
        {
          id: 'cl-1',
          organization_id: ORG_ID,
          item_key: 'stripe_connected',
          completed: true,
          completed_by: USER_ID,
          completed_at: '2026-01-05',
          metadata: {},
          created_at: '2026-01-01',
          updated_at: '2026-01-05',
        },
      ]);

      const result = await getChecklist(ORG_ID);
      expect(result).toHaveLength(1);
      expect(result[0].itemKey).toBe('stripe_connected');
      expect(result[0].completed).toBe(true);
    });
  });

  describe('completeChecklistItem', () => {
    it('upserts and returns mapped item', async () => {
      mockRepo.upsertChecklistItem.mockResolvedValue({
        id: 'cl-2',
        organization_id: ORG_ID,
        item_key: 'branding_set',
        completed: true,
        completed_by: USER_ID,
        completed_at: '2026-03-10',
        metadata: { color: '#000' },
        created_at: '2026-03-01',
        updated_at: '2026-03-10',
      });

      const result = await completeChecklistItem(ORG_ID, 'branding_set', USER_ID, {
        color: '#000',
      });
      expect(result.itemKey).toBe('branding_set');
      expect(result.completedBy).toBe(USER_ID);
    });
  });

  describe('getRecommendation', () => {
    it('recommends getting-started for new org with no donors', async () => {
      mockRepo.getOrgContext.mockResolvedValue({
        donorCount: 0,
        campaignCount: 0,
        donationCount: 0,
        stripeConnected: false,
      });
      mockRepo.findAllProgress.mockResolvedValue([]);
      mockRepo.findChecklistItems.mockResolvedValue([]);

      const result = await getRecommendation(USER_ID, ORG_ID);
      expect(result.track).toBe('getting-started');
      expect(result.stepOrder[0]).toBe('donors');
      expect(result.greeting).toContain('Welcome to DonorLens');
      expect(result.suggestedActions.length).toBeGreaterThan(0);
      expect(result.suggestedActions.length).toBeLessThanOrEqual(3);
    });

    it('recommends power-user when getting-started is completed', async () => {
      mockRepo.getOrgContext.mockResolvedValue({
        donorCount: 100,
        campaignCount: 3,
        donationCount: 50,
        stripeConnected: true,
      });
      mockRepo.findAllProgress.mockResolvedValue([
        { track: 'getting-started', status: 'completed' },
      ]);
      mockRepo.findChecklistItems.mockResolvedValue([
        { completed: true, item_key: 'stripe_connected' },
        { completed: true, item_key: 'team_invited' },
        { completed: true, item_key: 'branding_set' },
      ]);

      const result = await getRecommendation(USER_ID, ORG_ID);
      expect(result.track).toBe('power-user');
      expect(result.greeting).toContain('advanced features');
    });

    it('prioritizes dashboard for org with donors and Stripe', async () => {
      mockRepo.getOrgContext.mockResolvedValue({
        donorCount: 50,
        campaignCount: 1,
        donationCount: 10,
        stripeConnected: true,
      });
      mockRepo.findAllProgress.mockResolvedValue([]);
      mockRepo.findChecklistItems.mockResolvedValue([]);

      const result = await getRecommendation(USER_ID, ORG_ID);
      expect(result.stepOrder[0]).toBe('dashboard');
      expect(result.greeting).toContain('Welcome back');
    });

    it('suggests Stripe setup when not connected', async () => {
      mockRepo.getOrgContext.mockResolvedValue({
        donorCount: 10,
        campaignCount: 0,
        donationCount: 0,
        stripeConnected: false,
      });
      mockRepo.findAllProgress.mockResolvedValue([]);
      mockRepo.findChecklistItems.mockResolvedValue([]);

      const result = await getRecommendation(USER_ID, ORG_ID);
      expect(result.suggestedActions.some((a: string) => a.includes('Stripe'))).toBe(true);
    });

    it('suggests team invite when not completed', async () => {
      mockRepo.getOrgContext.mockResolvedValue({
        donorCount: 5,
        campaignCount: 0,
        donationCount: 0,
        stripeConnected: true,
      });
      mockRepo.findAllProgress.mockResolvedValue([]);
      mockRepo.findChecklistItems.mockResolvedValue([
        { completed: true, item_key: 'stripe_connected' },
      ]);

      const result = await getRecommendation(USER_ID, ORG_ID);
      expect(result.suggestedActions.some((a: string) => a.includes('team'))).toBe(true);
    });

    it('includes reasoning with org context', async () => {
      mockRepo.getOrgContext.mockResolvedValue({
        donorCount: 25,
        campaignCount: 2,
        donationCount: 15,
        stripeConnected: true,
      });
      mockRepo.findAllProgress.mockResolvedValue([]);
      mockRepo.findChecklistItems.mockResolvedValue([]);

      const result = await getRecommendation(USER_ID, ORG_ID);
      expect(result.reasoning).toContain('25 donors');
      expect(result.reasoning).toContain('2 campaigns');
      expect(result.reasoning).toContain('connected');
    });
  });

  describe('getAnalytics', () => {
    it('computes completion rate and avg steps', async () => {
      mockRepo.getOrgTourAnalytics.mockResolvedValue({
        progressRows: [
          { status: 'completed', completed_steps: JSON.stringify([0, 1, 2, 3]) },
          { status: 'in_progress', completed_steps: JSON.stringify([0, 1]) },
          { status: 'completed', completed_steps: JSON.stringify([0, 1, 2, 3]) },
        ],
        eventRows: [],
      });

      const result = await getAnalytics(ORG_ID, 'getting-started');
      expect(result.totalUsers).toBe(3);
      expect(result.completionRate).toBeCloseTo(2 / 3);
      expect(result.avgStepsCompleted).toBeCloseTo((4 + 2 + 4) / 3);
    });

    it('returns zero values for empty data', async () => {
      mockRepo.getOrgTourAnalytics.mockResolvedValue({
        progressRows: [],
        eventRows: [],
      });

      const result = await getAnalytics(ORG_ID, 'getting-started');
      expect(result.totalUsers).toBe(0);
      expect(result.completionRate).toBe(0);
      expect(result.avgStepsCompleted).toBe(0);
      expect(result.dropOffSteps).toEqual([]);
      expect(result.avgDuration).toBe(0);
    });

    it('computes drop-off steps from events', async () => {
      mockRepo.getOrgTourAnalytics.mockResolvedValue({
        progressRows: [],
        eventRows: [
          { step_id: 'donors', event_type: 'step_viewed' },
          { step_id: 'donors', event_type: 'step_viewed' },
          { step_id: 'donors', event_type: 'step_completed' },
          { step_id: 'campaigns', event_type: 'step_viewed' },
          { step_id: 'campaigns', event_type: 'step_viewed' },
          // campaigns never completed — 2 drop-offs
        ],
      });

      const result = await getAnalytics(ORG_ID, 'getting-started');
      expect(result.dropOffSteps).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ stepId: 'campaigns', dropOffCount: 2 }),
          expect.objectContaining({ stepId: 'donors', dropOffCount: 1 }),
        ])
      );
    });

    it('computes average duration from start/complete events', async () => {
      mockRepo.getOrgTourAnalytics.mockResolvedValue({
        progressRows: [],
        eventRows: [
          { user_id: 'u1', event_type: 'tour_started', created_at: '2026-03-01T10:00:00Z' },
          { user_id: 'u1', event_type: 'tour_completed', created_at: '2026-03-01T10:05:00Z' },
          { user_id: 'u2', event_type: 'tour_started', created_at: '2026-03-01T11:00:00Z' },
          { user_id: 'u2', event_type: 'tour_completed', created_at: '2026-03-01T11:10:00Z' },
        ],
      });

      const result = await getAnalytics(ORG_ID, 'getting-started');
      // u1: 5 min = 300000ms, u2: 10 min = 600000ms, avg = 450000ms
      expect(result.avgDuration).toBe(450000);
    });

    it('handles no matching start events for duration', async () => {
      mockRepo.getOrgTourAnalytics.mockResolvedValue({
        progressRows: [],
        eventRows: [
          { user_id: 'u1', event_type: 'tour_completed', created_at: '2026-03-01T10:05:00Z' },
        ],
      });

      const result = await getAnalytics(ORG_ID, 'getting-started');
      expect(result.avgDuration).toBe(0);
    });
  });
});
