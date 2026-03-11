import { db } from '../../infrastructure/database/kysely.js';
import type { TourEventType } from './types.js';

export async function findProgress(userId: string, organizationId: string, track: string) {
  return db
    .selectFrom('tour_progress')
    .where('user_id', '=', userId)
    .where('organization_id', '=', organizationId)
    .where('track', '=', track)
    .selectAll()
    .executeTakeFirst();
}

export async function findAllProgress(userId: string, organizationId: string) {
  return db
    .selectFrom('tour_progress')
    .where('user_id', '=', userId)
    .where('organization_id', '=', organizationId)
    .selectAll()
    .execute();
}

export async function upsertProgress(
  userId: string,
  organizationId: string,
  track: string,
  data: {
    currentStep: number;
    completedSteps?: number[];
    skippedSteps?: number[];
    status: string;
    aiPlan?: Record<string, unknown> | null;
    device?: string;
  }
) {
  const completedAt = data.status === 'completed' ? new Date() : null;

  return db
    .insertInto('tour_progress')
    .values({
      user_id: userId,
      organization_id: organizationId,
      track,
      current_step: data.currentStep,
      completed_steps: JSON.stringify(data.completedSteps ?? []) as any,
      skipped_steps: JSON.stringify(data.skippedSteps ?? []) as any,
      status: data.status,
      ai_plan: data.aiPlan ? (JSON.stringify(data.aiPlan) as any) : null,
      device: data.device ?? null,
      completed_at: completedAt,
    })
    .onConflict((oc) =>
      oc.columns(['user_id', 'organization_id', 'track']).doUpdateSet({
        current_step: data.currentStep,
        completed_steps: JSON.stringify(data.completedSteps ?? []) as any,
        skipped_steps: JSON.stringify(data.skippedSteps ?? []) as any,
        status: data.status,
        ai_plan: data.aiPlan ? (JSON.stringify(data.aiPlan) as any) : null,
        device: data.device ?? null,
        completed_at: completedAt,
        updated_at: new Date(),
      })
    )
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function insertEvent(
  userId: string,
  organizationId: string,
  data: {
    track: string;
    stepIndex?: number;
    stepId?: string;
    eventType: TourEventType;
    metadata: Record<string, unknown>;
    device?: string;
  }
) {
  return db
    .insertInto('tour_events')
    .values({
      user_id: userId,
      organization_id: organizationId,
      track: data.track,
      step_index: data.stepIndex ?? null,
      step_id: data.stepId ?? null,
      event_type: data.eventType,
      metadata: JSON.stringify(data.metadata) as any,
      device: data.device ?? null,
    })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function findChecklistItems(organizationId: string) {
  return db
    .selectFrom('setup_checklist')
    .where('organization_id', '=', organizationId)
    .selectAll()
    .execute();
}

export async function upsertChecklistItem(
  organizationId: string,
  itemKey: string,
  completedBy: string,
  metadata: Record<string, unknown>
) {
  return db
    .insertInto('setup_checklist')
    .values({
      organization_id: organizationId,
      item_key: itemKey,
      completed: true,
      completed_by: completedBy,
      completed_at: new Date(),
      metadata: JSON.stringify(metadata) as any,
    })
    .onConflict((oc) =>
      oc.columns(['organization_id', 'item_key']).doUpdateSet({
        completed: true,
        completed_by: completedBy,
        completed_at: new Date(),
        metadata: JSON.stringify(metadata) as any,
        updated_at: new Date(),
      })
    )
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function getOrgTourAnalytics(organizationId: string, track: string) {
  const progressRows = await db
    .selectFrom('tour_progress')
    .where('organization_id', '=', organizationId)
    .where('track', '=', track)
    .selectAll()
    .execute();

  const eventRows = await db
    .selectFrom('tour_events')
    .where('organization_id', '=', organizationId)
    .where('track', '=', track)
    .selectAll()
    .execute();

  return { progressRows, eventRows };
}

export async function getOrgContext(organizationId: string) {
  const [donorCount, campaignCount, donationCount, eventCount] = await Promise.all([
    db
      .selectFrom('contacts')
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null)
      .select(db.fn.countAll().as('count'))
      .executeTakeFirst(),
    db
      .selectFrom('campaigns')
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null)
      .select(db.fn.countAll().as('count'))
      .executeTakeFirst(),
    db
      .selectFrom('donations')
      .where('organization_id', '=', organizationId)
      .select(db.fn.countAll().as('count'))
      .executeTakeFirst(),
    db
      .selectFrom('events')
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null)
      .select(db.fn.countAll().as('count'))
      .executeTakeFirst(),
  ]);

  const stripeAccount = await db
    .selectFrom('stripe_accounts')
    .where('organization_id', '=', organizationId)
    .select(['charges_enabled', 'onboarding_complete'])
    .executeTakeFirst();

  return {
    donorCount: Number(donorCount?.count ?? 0),
    campaignCount: Number(campaignCount?.count ?? 0),
    donationCount: Number(donationCount?.count ?? 0),
    eventCount: Number(eventCount?.count ?? 0),
    stripeConnected: !!stripeAccount?.charges_enabled,
    stripeOnboarded: !!stripeAccount?.onboarding_complete,
  };
}
