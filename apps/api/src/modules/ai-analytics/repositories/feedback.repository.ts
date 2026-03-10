import { sql } from 'kysely';
import { db } from '../../../infrastructure/database/kysely.js';
import type { AIFeedback, AIFeedbackMetrics } from '../types.js';

export async function insertFeedback(data: {
  organizationId: string;
  userId: string;
  messageId: string;
  conversationId: string;
  rating: -1 | 1;
  comment?: string;
  tags?: string[];
}): Promise<AIFeedback> {
  const row = await db
    .insertInto('ai_message_feedback' as any)
    .values({
      organization_id: data.organizationId,
      user_id: data.userId,
      message_id: data.messageId,
      conversation_id: data.conversationId,
      rating: data.rating,
      comment: data.comment ?? null,
      tags: data.tags ? JSON.stringify(data.tags) : '{}',
    })
    .returningAll()
    .executeTakeFirstOrThrow();

  return mapRow(row);
}

export async function getFeedbackByMessage(
  messageId: string,
  userId: string
): Promise<AIFeedback | null> {
  const row = await db
    .selectFrom('ai_message_feedback' as any)
    .where('message_id', '=', messageId)
    .where('user_id', '=', userId)
    .selectAll()
    .executeTakeFirst();

  return row ? mapRow(row) : null;
}

export async function deleteFeedback(id: string, organizationId: string): Promise<void> {
  await db
    .deleteFrom('ai_message_feedback' as any)
    .where('id', '=', id)
    .where('organization_id', '=', organizationId)
    .execute();
}

export async function getFeedbackMetrics(
  organizationId: string,
  from?: Date,
  to?: Date
): Promise<AIFeedbackMetrics> {
  let query = db
    .selectFrom('ai_message_feedback' as any)
    .where('organization_id', '=', organizationId);

  if (from) query = query.where('created_at', '>=', from.toISOString() as any);
  if (to) query = query.where('created_at', '<=', to.toISOString() as any);

  const agg = await query
    .select([
      sql<number>`count(*)`.as('total'),
      sql<number>`count(*) filter (where rating = 1)`.as('positive'),
      sql<number>`count(*) filter (where rating = -1)`.as('negative'),
      sql<number>`coalesce(avg(rating), 0)`.as('avgRating'),
    ])
    .executeTakeFirstOrThrow();

  const trend = await db
    .selectFrom('ai_message_feedback' as any)
    .where('organization_id', '=', organizationId)
    .where('created_at', '>=', sql`now() - interval '30 days'`)
    .select([
      sql<string>`to_char(created_at::date, 'YYYY-MM-DD')`.as('date'),
      sql<number>`avg(rating)`.as('avgRating'),
      sql<number>`count(*)`.as('count'),
    ])
    .groupBy(sql`created_at::date`)
    .orderBy(sql`created_at::date`)
    .execute();

  const a = agg as any;
  return {
    totalFeedback: Number(a.total ?? 0),
    positiveCount: Number(a.positive ?? 0),
    negativeCount: Number(a.negative ?? 0),
    avgRating: Number(a.avgRating ?? 0),
    trend: trend.map((t: any) => ({
      date: t.date,
      avgRating: Number(t.avgRating ?? 0),
      count: Number(t.count ?? 0),
    })),
  };
}

function mapRow(row: any): AIFeedback {
  return {
    id: row.id,
    organizationId: row.organizationId ?? row.organization_id,
    userId: row.userId ?? row.user_id,
    messageId: row.messageId ?? row.message_id,
    conversationId: row.conversationId ?? row.conversation_id,
    rating: Number(row.rating) as -1 | 1,
    comment: row.comment ?? undefined,
    tags: row.tags ?? undefined,
    createdAt:
      (row.createdAt ?? row.created_at)?.toISOString?.() ?? row.createdAt ?? row.created_at,
  };
}
