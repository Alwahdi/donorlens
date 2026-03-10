import { sql } from 'kysely';
import { db } from '../../infrastructure/database/kysely.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { logger } from '../../infrastructure/observability/logger.js';
import * as feedbackRepo from './repositories/feedback.repository.js';
import * as telemetryRepo from './repositories/telemetry.repository.js';
import * as attributionRepo from './repositories/attribution.repository.js';
import * as experimentRepo from './repositories/experiment.repository.js';
import type {
  AIFeedback,
  AIAnalyticsOverview,
  AIToolMetrics,
  AIAttributionMetrics,
  AIFeedbackMetrics,
  AIExperiment,
  ExperimentVariantConfig,
  ExperimentResults,
} from './types.js';
import type {
  SubmitFeedbackInput,
  CreateExperimentInput,
  UpdateExperimentInput,
} from './validation.js';

// ─── Feedback ────────────────────────────────────────────────────────────────

export async function submitFeedback(
  organizationId: string,
  userId: string,
  input: SubmitFeedbackInput
): Promise<AIFeedback> {
  return feedbackRepo.insertFeedback({
    organizationId,
    userId,
    messageId: input.messageId,
    conversationId: input.conversationId,
    rating: input.rating,
    comment: input.comment,
    tags: input.tags,
  });
}

export async function getFeedback(messageId: string, userId: string): Promise<AIFeedback | null> {
  return feedbackRepo.getFeedbackByMessage(messageId, userId);
}

export async function deleteFeedback(id: string, organizationId: string): Promise<void> {
  return feedbackRepo.deleteFeedback(id, organizationId);
}

// ─── Telemetry (fire-and-forget from stream handler) ─────────────────────────

export async function recordToolCall(
  data: Parameters<typeof telemetryRepo.insertTelemetry>[0]
): Promise<void> {
  try {
    await telemetryRepo.insertTelemetry(data);
  } catch (err) {
    logger.warn({ err, toolName: data.toolName }, 'Failed to record tool telemetry');
  }
}

// ─── Attribution ─────────────────────────────────────────────────────────────

export async function attributeOutcome(
  data: Parameters<typeof attributionRepo.insertAttribution>[0]
) {
  return attributionRepo.insertAttribution(data);
}

export async function findRecentToolCalls(orgId: string, userId: string, windowHours = 72) {
  return telemetryRepo.getRecentByUser(orgId, userId, windowHours);
}

// ─── Experiments ─────────────────────────────────────────────────────────────

export async function createExperiment(
  organizationId: string,
  input: CreateExperimentInput
): Promise<AIExperiment> {
  return experimentRepo.createExperiment({
    organizationId,
    name: input.name,
    description: input.description,
    experimentType: input.experimentType,
    targetFlag: input.targetFlag,
    variants: input.variants,
    minSampleSize: input.minSampleSize,
    confidenceLevel: input.confidenceLevel,
  });
}

export async function updateExperiment(
  id: string,
  input: UpdateExperimentInput
): Promise<AIExperiment> {
  const update: any = {};
  if (input.status) update.status = input.status;
  if (input.winnerVariant) update.winnerVariant = input.winnerVariant;
  if (input.name) update.name = input.name;
  if (input.description !== undefined) update.description = input.description;
  if (input.status === 'running') update.startedAt = new Date();
  if (input.status === 'completed') update.endedAt = new Date();

  return experimentRepo.updateExperiment(id, update);
}

export async function deleteExperiment(id: string): Promise<void> {
  return experimentRepo.deleteExperiment(id);
}

export async function listExperiments(
  organizationId: string,
  status?: string
): Promise<AIExperiment[]> {
  return experimentRepo.listExperiments(organizationId, status);
}

export async function resolveExperiment(
  userId: string,
  organizationId: string
): Promise<{ experimentId: string; variantId: string; config: ExperimentVariantConfig } | null> {
  const running = await experimentRepo.getRunningExperiments(organizationId);
  if (running.length === 0) return null;

  const experiment = running[0];
  let assignment = await experimentRepo.getAssignment(experiment.id, userId);

  if (!assignment) {
    const variantId = selectVariant(experiment.variants);
    assignment = await experimentRepo.createAssignment({
      experimentId: experiment.id,
      organizationId,
      userId,
      variantId,
    });
  }

  const variant = experiment.variants.find((v) => v.id === assignment!.variantId);
  return {
    experimentId: experiment.id,
    variantId: assignment.variantId,
    config: variant?.config ?? {},
  };
}

function selectVariant(variants: { id: string; weight: number }[]): string {
  const totalWeight = variants.reduce((sum, v) => sum + v.weight, 0);
  let random = Math.random() * totalWeight;
  for (const v of variants) {
    random -= v.weight;
    if (random <= 0) return v.id;
  }
  return variants[variants.length - 1].id;
}

export async function getExperimentResults(id: string): Promise<ExperimentResults> {
  const experiment = await experimentRepo.getExperimentById(id);
  if (!experiment) throw new Error('Experiment not found');

  const counts = await experimentRepo.getVariantCounts(id);

  const variantResults = await Promise.all(
    experiment.variants.map(async (v) => {
      const sampleSize = counts[v.id] ?? 0;

      // Get feedback score per variant
      const feedbackRow = await (
        db
          .selectFrom('ai_message_feedback as f' as any)
          .innerJoin('ai_tool_telemetry as t' as any, (join: any) =>
            join.onRef('t.message_id', '=', 'f.message_id')
          ) as any
      )
        .where('t.experiment_id', '=', id)
        .where('t.variant', '=', v.id)
        .select(sql<number>`coalesce(avg(f.rating), 0)`.as('score'))
        .executeTakeFirst();

      // Get tool success rate per variant
      const toolRow = await db
        .selectFrom('ai_tool_telemetry' as any)
        .where('experiment_id', '=', id)
        .where('variant', '=', v.id)
        .select([
          sql<number>`count(*) filter (where success = true)`.as('successCount'),
          sql<number>`count(*)`.as('total'),
          sql<number>`avg(duration_ms)`.as('avgDuration'),
        ])
        .executeTakeFirst();

      const t = toolRow as any;
      const total = Number(t?.total ?? 0);
      const successCount = Number(t?.successCount ?? t?.success_count ?? 0);

      // Get attributed revenue per variant
      const revenueRow = await (
        db
          .selectFrom('ai_outcome_attributions as a' as any)
          .innerJoin('ai_tool_telemetry as t' as any, (join: any) =>
            join.onRef('t.id', '=', 'a.tool_telemetry_id')
          ) as any
      )
        .where('t.experiment_id', '=', id)
        .where('t.variant', '=', v.id)
        .select(sql<number>`coalesce(sum(a.outcome_value), 0)`.as('revenue'))
        .executeTakeFirst();

      return {
        variantId: v.id,
        name: v.name,
        sampleSize,
        feedbackScore: Number((feedbackRow as any)?.score ?? 0),
        toolSuccessRate: total > 0 ? successCount / total : 0,
        avgDurationMs: Math.round(Number(t?.avgDuration ?? t?.avg_duration ?? 0)),
        attributedRevenue: Number((revenueRow as any)?.revenue ?? 0),
      };
    })
  );

  const totalSamples = variantResults.reduce((s, v) => s + v.sampleSize, 0);

  return {
    experimentId: id,
    variants: variantResults,
    isSignificant: totalSamples >= experiment.minSampleSize,
    pValue: undefined,
  };
}

// ─── Analytics ───────────────────────────────────────────────────────────────

export async function getOverview(
  organizationId: string,
  from?: Date,
  to?: Date
): Promise<AIAnalyticsOverview> {
  const suffix = `${from?.toISOString() ?? ''}:${to?.toISOString() ?? ''}`;
  const cacheKey = `ai-analytics:overview:${organizationId}:${suffix}`;

  return cache.getOrSet(
    cacheKey,
    async () => {
      const [conversations, totalToolCalls, feedbackMetrics, revenue, topTools] = await Promise.all(
        [
          getConversationCount(organizationId, from, to),
          telemetryRepo.getTotalCalls(organizationId, from, to),
          feedbackRepo.getFeedbackMetrics(organizationId, from, to),
          attributionRepo.getOverviewRevenue(organizationId, from, to),
          telemetryRepo.getToolMetrics(organizationId, from, to),
        ]
      );

      return {
        totalConversations: conversations,
        totalToolCalls,
        avgFeedbackScore: feedbackMetrics.avgRating,
        positiveRate:
          feedbackMetrics.totalFeedback > 0
            ? feedbackMetrics.positiveCount / feedbackMetrics.totalFeedback
            : 0,
        attributedRevenue: {
          ...revenue,
          total: revenue.direct + revenue.assisted + revenue.influenced,
        },
        topTools: topTools.slice(0, 10).map((t) => ({
          toolName: t.toolName,
          count: t.totalCalls,
          successRate: t.successRate,
        })),
      };
    },
    60
  );
}

async function getConversationCount(
  organizationId: string,
  from?: Date,
  to?: Date
): Promise<number> {
  let query = db
    .selectFrom('ai_conversations' as any)
    .where('organization_id', '=', organizationId);

  if (from) query = query.where('created_at', '>=', from.toISOString() as any);
  if (to) query = query.where('created_at', '<=', to.toISOString() as any);

  const result = await query.select(sql<number>`count(*)`.as('count')).executeTakeFirstOrThrow();
  return Number((result as any).count ?? 0);
}

export async function getToolMetrics(
  organizationId: string,
  from?: Date,
  to?: Date
): Promise<AIToolMetrics[]> {
  return telemetryRepo.getToolMetrics(organizationId, from, to);
}

export async function getAttributionMetrics(
  organizationId: string,
  from?: Date,
  to?: Date
): Promise<AIAttributionMetrics[]> {
  return attributionRepo.getAttributionMetrics(organizationId, from, to);
}

export async function getFeedbackMetrics(
  organizationId: string,
  from?: Date,
  to?: Date
): Promise<AIFeedbackMetrics> {
  return feedbackRepo.getFeedbackMetrics(organizationId, from, to);
}
