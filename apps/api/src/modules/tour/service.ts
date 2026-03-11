import * as repo from './repository.js';
import type {
  TourProgress,
  TourEvent,
  SetupChecklistItem,
  TourRecommendation,
  TourAnalytics,
  AIPlan,
} from './types.js';

function parseJson(val: unknown): any {
  if (typeof val === 'string') return JSON.parse(val);
  return val ?? [];
}

function rowToProgress(row: any): TourProgress {
  return {
    id: row.id,
    userId: row.userId ?? row.user_id,
    organizationId: row.organizationId ?? row.organization_id,
    track: row.track,
    currentStep: row.currentStep ?? row.current_step ?? 0,
    completedSteps: parseJson(row.completedSteps ?? row.completed_steps),
    skippedSteps: parseJson(row.skippedSteps ?? row.skipped_steps),
    status: row.status,
    aiPlan: parseJson(row.aiPlan ?? row.ai_plan) || null,
    device: row.device,
    completedAt: row.completedAt ?? row.completed_at ?? null,
    createdAt: row.createdAt ?? row.created_at,
    updatedAt: row.updatedAt ?? row.updated_at,
  };
}

function rowToEvent(row: any): TourEvent {
  return {
    id: row.id,
    userId: row.userId ?? row.user_id,
    organizationId: row.organizationId ?? row.organization_id,
    track: row.track,
    stepIndex: row.stepIndex ?? row.step_index ?? null,
    stepId: row.stepId ?? row.step_id ?? null,
    eventType: row.eventType ?? row.event_type,
    metadata: parseJson(row.metadata),
    device: row.device,
    createdAt: row.createdAt ?? row.created_at,
  };
}

function rowToChecklistItem(row: any): SetupChecklistItem {
  return {
    id: row.id,
    organizationId: row.organizationId ?? row.organization_id,
    itemKey: row.itemKey ?? row.item_key,
    completed: row.completed,
    completedBy: row.completedBy ?? row.completed_by ?? null,
    completedAt: row.completedAt ?? row.completed_at ?? null,
    metadata: parseJson(row.metadata),
    createdAt: row.createdAt ?? row.created_at,
    updatedAt: row.updatedAt ?? row.updated_at,
  };
}

export async function getProgress(
  userId: string,
  organizationId: string,
  track: string
): Promise<TourProgress> {
  const row = await repo.findProgress(userId, organizationId, track);
  if (!row) {
    return {
      id: 'default',
      userId,
      organizationId,
      track: track as any,
      currentStep: 0,
      completedSteps: [],
      skippedSteps: [],
      status: 'not_started',
      aiPlan: null,
      device: null,
      completedAt: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }
  return rowToProgress(row);
}

export async function getAllProgress(
  userId: string,
  organizationId: string
): Promise<TourProgress[]> {
  const rows = await repo.findAllProgress(userId, organizationId);
  return rows.map(rowToProgress);
}

export async function updateProgress(
  userId: string,
  organizationId: string,
  data: {
    track: string;
    currentStep: number;
    completedSteps?: number[];
    skippedSteps?: number[];
    status: string;
    device?: string;
  }
): Promise<TourProgress> {
  const existing = await repo.findProgress(userId, organizationId, data.track);
  const completedSteps = data.completedSteps ?? parseJson(existing?.completed_steps ?? '[]');
  const skippedSteps = data.skippedSteps ?? parseJson(existing?.skipped_steps ?? '[]');
  const aiPlan = existing ? parseJson(existing.ai_plan) : null;

  const row = await repo.upsertProgress(userId, organizationId, data.track, {
    currentStep: data.currentStep,
    completedSteps,
    skippedSteps,
    status: data.status,
    aiPlan,
    device: data.device,
  });

  return rowToProgress(row);
}

export async function trackEvent(
  userId: string,
  organizationId: string,
  data: {
    track: string;
    stepIndex?: number;
    stepId?: string;
    eventType: any;
    metadata: Record<string, unknown>;
    device?: string;
  }
): Promise<TourEvent> {
  const row = await repo.insertEvent(userId, organizationId, data);
  return rowToEvent(row);
}

export async function getChecklist(organizationId: string): Promise<SetupChecklistItem[]> {
  const rows = await repo.findChecklistItems(organizationId);
  return rows.map(rowToChecklistItem);
}

export async function completeChecklistItem(
  organizationId: string,
  itemKey: string,
  userId: string,
  metadata: Record<string, unknown>
): Promise<SetupChecklistItem> {
  const row = await repo.upsertChecklistItem(organizationId, itemKey, userId, metadata);
  return rowToChecklistItem(row);
}

export async function getRecommendation(
  userId: string,
  organizationId: string
): Promise<TourRecommendation> {
  const [context, allProgress, checklist] = await Promise.all([
    repo.getOrgContext(organizationId),
    repo.findAllProgress(userId, organizationId),
    repo.findChecklistItems(organizationId),
  ]);

  const completedTracks = new Set(
    allProgress.filter((p: any) => (p.status ?? p.status) === 'completed').map((p: any) => p.track)
  );
  const completedItems = new Set(
    checklist.filter((c: any) => c.completed).map((c: any) => c.itemKey ?? c.item_key)
  );

  // Build adaptive step order based on org context
  const stepOrder: string[] = [];
  const suggestedActions: string[] = [];
  let greeting: string;

  if (context.donorCount === 0) {
    stepOrder.push('donors', 'dashboard');
    suggestedActions.push('Import your donor list via CSV or Excel');
  } else {
    stepOrder.push('dashboard');
  }

  if (context.stripeConnected) {
    stepOrder.push('donations');
    if (context.donationCount === 0) {
      suggestedActions.push('Record your first donation');
    }
  } else {
    suggestedActions.push('Connect Stripe to accept online donations');
  }

  if (!stepOrder.includes('donors')) stepOrder.push('donors');
  if (!stepOrder.includes('donations')) stepOrder.push('donations');
  stepOrder.push('campaigns', 'communications', 'reports', 'donix');

  // Generate contextual greeting
  if (context.donorCount > 0 && context.stripeConnected) {
    greeting = `Welcome back! You have ${context.donorCount} donors and Stripe is connected. Let me show you how to maximize your fundraising.`;
  } else if (context.donorCount > 0) {
    greeting = `Great start — you have ${context.donorCount} donors already! Let me walk you through the platform so you can engage them effectively.`;
  } else {
    greeting = `Welcome to DonorLens! Let me give you a personalized tour and help you get set up in minutes.`;
  }

  // Determine which track to recommend
  let track: any = 'getting-started';
  if (completedTracks.has('getting-started')) {
    track = 'power-user';
    greeting = `You've completed the basics! Ready to unlock advanced features?`;
  }

  if (!completedItems.has('stripe_connected') && !context.stripeConnected) {
    suggestedActions.push('Set up Stripe to start accepting payments');
  }
  if (!completedItems.has('team_invited')) {
    suggestedActions.push('Invite your team members');
  }
  if (!completedItems.has('branding_set')) {
    suggestedActions.push('Customize your branding and colors');
  }

  return {
    track,
    stepOrder,
    reasoning: `Based on your org data: ${context.donorCount} donors, ${context.campaignCount} campaigns, Stripe ${context.stripeConnected ? 'connected' : 'not connected'}`,
    suggestedActions: suggestedActions.slice(0, 3),
    greeting,
  };
}

export async function getAnalytics(organizationId: string, track: string): Promise<TourAnalytics> {
  const { progressRows, eventRows } = await repo.getOrgTourAnalytics(organizationId, track);

  const totalUsers = progressRows.length;
  const completed = progressRows.filter((r: any) => r.status === 'completed').length;
  const completionRate = totalUsers > 0 ? completed / totalUsers : 0;

  const stepsCompletedArr = progressRows.map((r: any) => {
    const steps = parseJson(r.completedSteps ?? r.completed_steps);
    return Array.isArray(steps) ? steps.length : 0;
  });
  const avgStepsCompleted =
    stepsCompletedArr.length > 0
      ? stepsCompletedArr.reduce((a: number, b: number) => a + b, 0) / stepsCompletedArr.length
      : 0;

  // Calculate drop-off by step
  const stepViewCounts: Record<string, number> = {};
  const stepCompleteCounts: Record<string, number> = {};
  for (const e of eventRows) {
    const sid = (e as any).stepId ?? (e as any).step_id ?? '';
    const type = (e as any).eventType ?? (e as any).event_type;
    if (type === 'step_viewed') stepViewCounts[sid] = (stepViewCounts[sid] ?? 0) + 1;
    if (type === 'step_completed') stepCompleteCounts[sid] = (stepCompleteCounts[sid] ?? 0) + 1;
  }

  const dropOffSteps = Object.keys(stepViewCounts)
    .map((stepId) => ({
      stepId,
      dropOffCount: (stepViewCounts[stepId] ?? 0) - (stepCompleteCounts[stepId] ?? 0),
    }))
    .filter((d) => d.dropOffCount > 0)
    .sort((a, b) => b.dropOffCount - a.dropOffCount);

  // Average duration (from tour_started to tour_completed)
  const startEvents = eventRows.filter(
    (e: any) => (e.eventType ?? e.event_type) === 'tour_started'
  );
  const endEvents = eventRows.filter(
    (e: any) => (e.eventType ?? e.event_type) === 'tour_completed'
  );
  let avgDuration = 0;
  if (startEvents.length > 0 && endEvents.length > 0) {
    const durations: number[] = [];
    for (const end of endEvents) {
      const uid = (end as any).userId ?? (end as any).user_id;
      const start = startEvents.find((s: any) => ((s as any).userId ?? (s as any).user_id) === uid);
      if (start) {
        const d =
          new Date((end as any).createdAt ?? (end as any).created_at).getTime() -
          new Date((start as any).createdAt ?? (start as any).created_at).getTime();
        if (d > 0) durations.push(d);
      }
    }
    avgDuration =
      durations.length > 0 ? durations.reduce((a, b) => a + b, 0) / durations.length : 0;
  }

  return {
    totalUsers,
    completionRate,
    avgStepsCompleted,
    dropOffSteps,
    avgDuration,
  };
}
