import { sql } from 'kysely';
import { db } from '../../../infrastructure/database/kysely.js';
import type { AIToolTelemetry, AIToolMetrics } from '../types.js';

export async function insertTelemetry(data: {
  organizationId: string;
  conversationId?: string;
  messageId?: string;
  userId?: string;
  toolName: string;
  toolInput: Record<string, unknown>;
  toolResultSummary?: string;
  success: boolean;
  errorMessage?: string;
  durationMs: number;
  modelTier?: string;
  round?: number;
  experimentId?: string;
  variant?: string;
}): Promise<void> {
  await db
    .insertInto('ai_tool_telemetry' as any)
    .values({
      organization_id: data.organizationId,
      conversation_id: data.conversationId ?? null,
      message_id: data.messageId ?? null,
      user_id: data.userId ?? null,
      tool_name: data.toolName,
      tool_input: JSON.stringify(data.toolInput),
      tool_result_summary: data.toolResultSummary ?? null,
      success: data.success,
      error_message: data.errorMessage ?? null,
      duration_ms: data.durationMs,
      model_tier: data.modelTier ?? null,
      round: data.round ?? null,
      experiment_id: data.experimentId ?? null,
      variant: data.variant ?? null,
    })
    .execute();
}

export async function getToolMetrics(
  organizationId: string,
  from?: Date,
  to?: Date
): Promise<AIToolMetrics[]> {
  let query = db
    .selectFrom('ai_tool_telemetry' as any)
    .where('organization_id', '=', organizationId);

  if (from) query = query.where('created_at', '>=', from.toISOString() as any);
  if (to) query = query.where('created_at', '<=', to.toISOString() as any);

  const rows = await query
    .select([
      'tool_name',
      sql<number>`count(*)`.as('totalCalls'),
      sql<number>`count(*) filter (where success = true)`.as('successCount'),
      sql<number>`avg(duration_ms)`.as('avgDurationMs'),
    ])
    .groupBy('tool_name')
    .orderBy(sql`count(*) desc`)
    .execute();

  return rows.map((r: any) => {
    const total = Number(r.totalCalls ?? r.total_calls ?? 0);
    const success = Number(r.successCount ?? r.success_count ?? 0);
    return {
      toolName: r.toolName ?? r.tool_name,
      totalCalls: total,
      successRate: total > 0 ? success / total : 0,
      avgDurationMs: Math.round(Number(r.avgDurationMs ?? r.avg_duration_ms ?? 0)),
      errorRate: total > 0 ? (total - success) / total : 0,
    };
  });
}

export async function getRecentByUser(
  organizationId: string,
  userId: string,
  windowHours: number = 72
): Promise<AIToolTelemetry[]> {
  const rows = await db
    .selectFrom('ai_tool_telemetry' as any)
    .where('organization_id', '=', organizationId)
    .where('user_id', '=', userId)
    .where('created_at', '>=', sql`now() - ${windowHours}::int * interval '1 hour'`)
    .selectAll()
    .orderBy('created_at', 'desc')
    .limit(200)
    .execute();

  return rows.map(mapRow);
}

export async function getTotalCalls(
  organizationId: string,
  from?: Date,
  to?: Date
): Promise<number> {
  let query = db
    .selectFrom('ai_tool_telemetry' as any)
    .where('organization_id', '=', organizationId);

  if (from) query = query.where('created_at', '>=', from.toISOString() as any);
  if (to) query = query.where('created_at', '<=', to.toISOString() as any);

  const result = await query.select(sql<number>`count(*)`.as('count')).executeTakeFirstOrThrow();

  return Number((result as any).count ?? 0);
}

function mapRow(row: any): AIToolTelemetry {
  return {
    id: row.id,
    organizationId: row.organizationId ?? row.organization_id,
    conversationId: row.conversationId ?? row.conversation_id ?? undefined,
    messageId: row.messageId ?? row.message_id ?? undefined,
    userId: row.userId ?? row.user_id ?? undefined,
    toolName: row.toolName ?? row.tool_name,
    toolInput: row.toolInput ?? row.tool_input ?? {},
    toolResultSummary: row.toolResultSummary ?? row.tool_result_summary ?? undefined,
    success: row.success,
    errorMessage: row.errorMessage ?? row.error_message ?? undefined,
    durationMs: Number(row.durationMs ?? row.duration_ms ?? 0),
    modelTier: row.modelTier ?? row.model_tier ?? undefined,
    round: row.round != null ? Number(row.round) : undefined,
    experimentId: row.experimentId ?? row.experiment_id ?? undefined,
    variant: row.variant ?? undefined,
    createdAt:
      (row.createdAt ?? row.created_at)?.toISOString?.() ?? row.createdAt ?? row.created_at,
  };
}
