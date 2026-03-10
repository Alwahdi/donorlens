import { sql } from 'kysely';
import { db } from '../../../infrastructure/database/kysely.js';
import type { AIOutcomeAttribution, AIAttributionMetrics } from '../types.js';

export async function insertAttribution(data: {
  organizationId: string;
  conversationId?: string;
  messageId?: string;
  toolTelemetryId?: string;
  userId?: string;
  aiAction: string;
  aiActionInput?: Record<string, unknown>;
  outcomeEvent: string;
  outcomeEntityType: string;
  outcomeEntityId: string;
  outcomeValue?: number;
  outcomeMetadata?: Record<string, unknown>;
  attributionType: 'direct' | 'assisted' | 'influenced';
  attributionWindowHours?: number;
}): Promise<AIOutcomeAttribution> {
  const row = await db
    .insertInto('ai_outcome_attributions' as any)
    .values({
      organization_id: data.organizationId,
      conversation_id: data.conversationId ?? null,
      message_id: data.messageId ?? null,
      tool_telemetry_id: data.toolTelemetryId ?? null,
      user_id: data.userId ?? null,
      ai_action: data.aiAction,
      ai_action_input: JSON.stringify(data.aiActionInput ?? {}),
      outcome_event: data.outcomeEvent,
      outcome_entity_type: data.outcomeEntityType,
      outcome_entity_id: data.outcomeEntityId,
      outcome_value: data.outcomeValue ?? null,
      outcome_metadata: JSON.stringify(data.outcomeMetadata ?? {}),
      attribution_type: data.attributionType,
      attribution_window_hours: data.attributionWindowHours ?? 72,
    })
    .returningAll()
    .executeTakeFirstOrThrow();

  return mapRow(row);
}

export async function getAttributionMetrics(
  organizationId: string,
  from?: Date,
  to?: Date
): Promise<AIAttributionMetrics[]> {
  let query = db
    .selectFrom('ai_outcome_attributions' as any)
    .where('organization_id', '=', organizationId);

  if (from) query = query.where('created_at', '>=', from.toISOString() as any);
  if (to) query = query.where('created_at', '<=', to.toISOString() as any);

  const rows = await query
    .select([
      'outcome_event',
      sql<number>`count(*)`.as('count'),
      sql<number>`coalesce(sum(outcome_value), 0)`.as('totalValue'),
      sql<number>`count(*) filter (where attribution_type = 'direct')`.as('directCount'),
      sql<number>`count(*) filter (where attribution_type = 'assisted')`.as('assistedCount'),
      sql<number>`count(*) filter (where attribution_type = 'influenced')`.as('influencedCount'),
    ])
    .groupBy('outcome_event')
    .orderBy(sql`count(*) desc`)
    .execute();

  return rows.map((r: any) => ({
    outcomeEvent: r.outcomeEvent ?? r.outcome_event,
    count: Number(r.count ?? 0),
    totalValue: Number(r.totalValue ?? r.total_value ?? 0),
    directCount: Number(r.directCount ?? r.direct_count ?? 0),
    assistedCount: Number(r.assistedCount ?? r.assisted_count ?? 0),
    influencedCount: Number(r.influencedCount ?? r.influenced_count ?? 0),
  }));
}

export async function getOverviewRevenue(
  organizationId: string,
  from?: Date,
  to?: Date
): Promise<{ direct: number; assisted: number; influenced: number }> {
  let query = db
    .selectFrom('ai_outcome_attributions' as any)
    .where('organization_id', '=', organizationId);

  if (from) query = query.where('created_at', '>=', from.toISOString() as any);
  if (to) query = query.where('created_at', '<=', to.toISOString() as any);

  const row = await query
    .select([
      sql<number>`coalesce(sum(outcome_value) filter (where attribution_type = 'direct'), 0)`.as(
        'direct'
      ),
      sql<number>`coalesce(sum(outcome_value) filter (where attribution_type = 'assisted'), 0)`.as(
        'assisted'
      ),
      sql<number>`coalesce(sum(outcome_value) filter (where attribution_type = 'influenced'), 0)`.as(
        'influenced'
      ),
    ])
    .executeTakeFirstOrThrow();

  const r = row as any;
  return {
    direct: Number(r.direct ?? 0),
    assisted: Number(r.assisted ?? 0),
    influenced: Number(r.influenced ?? 0),
  };
}

function mapRow(row: any): AIOutcomeAttribution {
  return {
    id: row.id,
    organizationId: row.organizationId ?? row.organization_id,
    conversationId: row.conversationId ?? row.conversation_id ?? undefined,
    messageId: row.messageId ?? row.message_id ?? undefined,
    toolTelemetryId: row.toolTelemetryId ?? row.tool_telemetry_id ?? undefined,
    userId: row.userId ?? row.user_id ?? undefined,
    aiAction: row.aiAction ?? row.ai_action,
    aiActionInput: row.aiActionInput ?? row.ai_action_input ?? {},
    outcomeEvent: row.outcomeEvent ?? row.outcome_event,
    outcomeEntityType: row.outcomeEntityType ?? row.outcome_entity_type,
    outcomeEntityId: row.outcomeEntityId ?? row.outcome_entity_id,
    outcomeValue: row.outcomeValue ?? row.outcome_value ?? undefined,
    outcomeMetadata: row.outcomeMetadata ?? row.outcome_metadata ?? {},
    attributionType: row.attributionType ?? row.attribution_type,
    attributionWindowHours: Number(
      row.attributionWindowHours ?? row.attribution_window_hours ?? 72
    ),
    attributedAt:
      (row.attributedAt ?? row.attributed_at)?.toISOString?.() ??
      row.attributedAt ??
      row.attributed_at,
    createdAt:
      (row.createdAt ?? row.created_at)?.toISOString?.() ?? row.createdAt ?? row.created_at,
  };
}
