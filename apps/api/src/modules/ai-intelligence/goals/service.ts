import { db } from '../../../infrastructure/database/kysely.js';
import { sql } from 'kysely';
import { anthropic } from '../../../infrastructure/ai/providers/anthropic.js';
import { logger } from '../../../infrastructure/observability/logger.js';

type GoalType = 'annual' | 'quarterly' | 'campaign' | 'custom';
type GoalMetric = 'total_raised' | 'donor_count' | 'new_donors' | 'recurring_donors' | 'avg_gift';
type GoalStatus = 'active' | 'completed' | 'missed' | 'paused';

interface CreateGoalData {
  name: string;
  goalType: GoalType;
  metric: GoalMetric;
  targetValue: number;
  startDate: string;
  endDate: string;
  campaignId?: string;
  milestones?: number[];
}

interface UpdateGoalData {
  name?: string;
  targetValue?: number;
  endDate?: string;
  status?: GoalStatus;
  milestones?: number[];
}

export async function createGoal(orgId: string, data: CreateGoalData) {
  const milestones = (data.milestones ?? [25, 50, 75, 100]).map((pct) => ({
    percent: pct,
    reached: false,
    reachedAt: null,
  }));

  const goal = await db
    .insertInto('fundraising_goals')
    .values({
      organization_id: orgId,
      name: data.name,
      goal_type: data.goalType,
      metric: data.metric,
      target_value: data.targetValue,
      start_date: data.startDate,
      end_date: data.endDate,
      campaign_id: data.campaignId ?? null,
      milestones: JSON.stringify(milestones) as any,
    })
    .returningAll()
    .executeTakeFirstOrThrow();

  return goal;
}

export async function listGoals(orgId: string, filters: { status?: GoalStatus } = {}) {
  let query = db
    .selectFrom('fundraising_goals')
    .where('organization_id', '=', orgId)
    .orderBy('created_at', 'desc');

  if (filters.status) {
    query = query.where('status', '=', filters.status);
  }

  return query.selectAll().execute();
}

export async function getGoal(orgId: string, goalId: string) {
  const goal = await db
    .selectFrom('fundraising_goals')
    .where('id', '=', goalId)
    .where('organization_id', '=', orgId)
    .selectAll()
    .executeTakeFirst();

  if (!goal) return null;

  const latestSnapshot = await db
    .selectFrom('goal_snapshots')
    .where('goal_id', '=', goalId)
    .orderBy('snapshot_date', 'desc')
    .selectAll()
    .limit(1)
    .executeTakeFirst();

  return { ...goal, latestSnapshot: latestSnapshot ?? null };
}

export async function updateGoal(orgId: string, goalId: string, data: UpdateGoalData) {
  const updates: Record<string, any> = { updated_at: new Date() };
  if (data.name !== undefined) updates.name = data.name;
  if (data.targetValue !== undefined) updates.target_value = data.targetValue;
  if (data.endDate !== undefined) updates.end_date = data.endDate;
  if (data.status !== undefined) updates.status = data.status;
  if (data.milestones !== undefined) {
    updates.milestones = JSON.stringify(
      data.milestones.map((pct) => ({ percent: pct, reached: false, reachedAt: null }))
    );
  }

  return db
    .updateTable('fundraising_goals')
    .set(updates)
    .where('id', '=', goalId)
    .where('organization_id', '=', orgId)
    .returningAll()
    .executeTakeFirst();
}

export async function deleteGoal(orgId: string, goalId: string) {
  return db
    .deleteFrom('fundraising_goals')
    .where('id', '=', goalId)
    .where('organization_id', '=', orgId)
    .executeTakeFirst();
}

export async function computeCurrentValue(
  orgId: string,
  goal: { metric: string; startDate: string; endDate: string; campaignId?: string | null }
) {
  const { metric, startDate, endDate, campaignId } = goal;

  switch (metric) {
    case 'total_raised': {
      let q = db
        .selectFrom('donations')
        .where('organization_id', '=', orgId)
        .where('donation_date' as any, '>=', startDate)
        .where('donation_date' as any, '<=', endDate);
      if (campaignId) q = q.where('campaign_id', '=', campaignId);
      const result = await q
        .select(sql<number>`COALESCE(SUM(amount), 0)`.as('total'))
        .executeTakeFirst();
      return Number(result?.total ?? 0);
    }

    case 'donor_count': {
      let q = db
        .selectFrom('donations')
        .where('organization_id', '=', orgId)
        .where('donation_date' as any, '>=', startDate)
        .where('donation_date' as any, '<=', endDate);
      if (campaignId) q = q.where('campaign_id', '=', campaignId);
      const result = await q
        .select(sql<number>`COUNT(DISTINCT contact_id)`.as('total'))
        .executeTakeFirst();
      return Number(result?.total ?? 0);
    }

    case 'new_donors': {
      const result = await db
        .selectFrom('contacts')
        .where('organization_id', '=', orgId)
        .where('created_at' as any, '>=', sql`${startDate}::timestamptz` as any)
        .where('created_at' as any, '<=', sql`${endDate}::timestamptz` as any)
        .where('total_gifts' as any, '>', 0)
        .select(sql<number>`COUNT(*)`.as('total'))
        .executeTakeFirst();
      return Number(result?.total ?? 0);
    }

    case 'recurring_donors': {
      const result = await db
        .selectFrom('recurring_donation_subscriptions')
        .where('organization_id', '=', orgId)
        .where('status', '=', 'active')
        .select(sql<number>`COUNT(*)`.as('total'))
        .executeTakeFirst();
      return Number(result?.total ?? 0);
    }

    case 'avg_gift': {
      let q = db
        .selectFrom('donations')
        .where('organization_id', '=', orgId)
        .where('donation_date' as any, '>=', startDate)
        .where('donation_date' as any, '<=', endDate);
      if (campaignId) q = q.where('campaign_id', '=', campaignId);
      const result = await q
        .select(sql<number>`COALESCE(AVG(amount), 0)`.as('total'))
        .executeTakeFirst();
      return Number(result?.total ?? 0);
    }

    default:
      return 0;
  }
}

export async function computeSnapshot(orgId: string, goalId: string) {
  const row = await db
    .selectFrom('fundraising_goals')
    .where('id', '=', goalId)
    .where('organization_id', '=', orgId)
    .selectAll()
    .executeTakeFirst();

  if (!row) return null;

  // CamelCasePlugin converts result keys to camelCase at runtime
  const goal = row as any;

  const currentValue = await computeCurrentValue(orgId, {
    metric: goal.metric,
    startDate: goal.startDate ?? goal.start_date,
    endDate: goal.endDate ?? goal.end_date,
    campaignId: goal.campaignId ?? goal.campaign_id,
  });

  const startMs = new Date(goal.startDate ?? goal.start_date).getTime();
  const endMs = new Date(goal.endDate ?? goal.end_date).getTime();
  const nowMs = Date.now();
  const totalDays = Math.max(1, (endMs - startMs) / 86_400_000);
  const elapsedDays = Math.max(1, Math.min(totalDays, (nowMs - startMs) / 86_400_000));
  const remainingDays = Math.max(0, totalDays - elapsedDays);
  const targetValue = Number(goal.targetValue ?? goal.target_value);

  const progressRatio = targetValue > 0 ? currentValue / targetValue : 0;
  const timeRatio = elapsedDays / totalDays;
  const paceScore = Math.round((timeRatio > 0 ? progressRatio / timeRatio : 0) * 10000) / 10000;

  const dailyRate = elapsedDays > 0 ? currentValue / elapsedDays : 0;
  const projectedValue = Math.round((currentValue + dailyRate * remainingDays) * 100) / 100;

  let aiCommentary: string | null = null;
  try {
    const prompt = `Goal: "${goal.name}". Target: $${targetValue.toLocaleString()}. Current: $${currentValue.toLocaleString()}. Pace score: ${paceScore.toFixed(2)} (1.0 = on track). ${remainingDays.toFixed(0)} days remaining. Projected final: $${projectedValue.toLocaleString()}. Give 1-2 sentence commentary on progress and one actionable suggestion.`;
    aiCommentary = await anthropic.complete({
      messages: [{ role: 'user', content: prompt }],
      system: 'You are a fundraising advisor. Be concise, specific, and actionable. No markdown.',
      maxTokens: 150,
      temperature: 0.7,
    });
  } catch (err) {
    logger.warn({ err, goalId }, 'Failed to generate AI commentary for goal snapshot');
  }

  const today = new Date().toISOString().slice(0, 10);

  await db
    .insertInto('goal_snapshots')
    .values({
      goal_id: goalId,
      organization_id: orgId,
      current_value: currentValue,
      pace_score: paceScore,
      projected_value: projectedValue,
      ai_commentary: aiCommentary,
      snapshot_date: today,
    })
    .onConflict((oc) =>
      oc.columns(['goal_id', 'snapshot_date']).doUpdateSet({
        current_value: currentValue,
        pace_score: paceScore,
        projected_value: projectedValue,
        ai_commentary: aiCommentary,
      })
    )
    .execute();

  await db
    .updateTable('fundraising_goals')
    .set({ current_value: currentValue, updated_at: new Date() })
    .where('id', '=', goalId)
    .execute();

  // Check milestones
  const milestones: Array<{ percent: number; reached: boolean; reachedAt: string | null }> =
    Array.isArray(goal.milestones) ? goal.milestones : [];
  let milestonesChanged = false;

  for (const ms of milestones) {
    if (!ms.reached && targetValue > 0 && (currentValue / targetValue) * 100 >= ms.percent) {
      ms.reached = true;
      ms.reachedAt = new Date().toISOString();
      milestonesChanged = true;

      try {
        await db
          .insertInto('donix_alerts')
          .values({
            organization_id: orgId,
            alert_type: 'goal_milestone',
            severity: 'info',
            title: `Goal "${goal.name}" reached ${ms.percent}%`,
            description: `Current value: $${currentValue.toLocaleString()} of $${targetValue.toLocaleString()} target.`,
            entity_type: 'goal',
            entity_id: goalId,
          })
          .execute();
      } catch (err) {
        logger.warn({ err, goalId, percent: ms.percent }, 'Failed to create milestone alert');
      }
    }
  }

  if (milestonesChanged) {
    await db
      .updateTable('fundraising_goals')
      .set({ milestones: JSON.stringify(milestones) as any })
      .where('id', '=', goalId)
      .execute();
  }

  // Auto-complete if 100% reached
  if (currentValue >= targetValue && goal.status === 'active') {
    await db
      .updateTable('fundraising_goals')
      .set({ status: 'completed', updated_at: new Date() })
      .where('id', '=', goalId)
      .execute();
  }

  return { currentValue, paceScore, projectedValue, aiCommentary };
}

export async function getSnapshots(orgId: string, goalId: string, opts: { days?: number } = {}) {
  const days = opts.days ?? 30;
  const since = new Date();
  since.setDate(since.getDate() - days);

  return db
    .selectFrom('goal_snapshots')
    .where('goal_id', '=', goalId)
    .where('organization_id', '=', orgId)
    .where('snapshot_date', '>=', since.toISOString().slice(0, 10))
    .orderBy('snapshot_date', 'asc')
    .selectAll()
    .execute();
}

export async function whatIfScenario(
  orgId: string,
  goalId: string,
  params: { adjustedDailyRate?: number; additionalDays?: number }
) {
  const row = await db
    .selectFrom('fundraising_goals')
    .where('id', '=', goalId)
    .where('organization_id', '=', orgId)
    .selectAll()
    .executeTakeFirst();

  if (!row) return null;

  const goal = row as any;
  const currentValue = Number(goal.currentValue ?? goal.current_value);
  const targetValue = Number(goal.targetValue ?? goal.target_value);
  const startMs = new Date(goal.startDate ?? goal.start_date).getTime();
  const endMs = new Date(goal.endDate ?? goal.end_date).getTime();
  const nowMs = Date.now();
  const elapsedDays = Math.max(1, (nowMs - startMs) / 86_400_000);
  const baseDailyRate = currentValue / elapsedDays;

  const dailyRate = params.adjustedDailyRate ?? baseDailyRate;
  const totalDays = (endMs - startMs) / 86_400_000 + (params.additionalDays ?? 0);
  const remainingDays = Math.max(0, totalDays - elapsedDays);
  const projectedValue = Math.round((currentValue + dailyRate * remainingDays) * 100) / 100;
  const willMeetGoal = projectedValue >= targetValue;
  const gapOrSurplus = Math.round((projectedValue - targetValue) * 100) / 100;
  const requiredDailyRate =
    remainingDays > 0
      ? Math.round(((targetValue - currentValue) / remainingDays) * 100) / 100
      : null;

  return {
    currentValue,
    targetValue,
    baseDailyRate: Math.round(baseDailyRate * 100) / 100,
    adjustedDailyRate: Math.round(dailyRate * 100) / 100,
    remainingDays: Math.round(remainingDays),
    projectedValue,
    willMeetGoal,
    gapOrSurplus,
    requiredDailyRate,
  };
}
