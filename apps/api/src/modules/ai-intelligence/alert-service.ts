import { db } from '../../infrastructure/database/kysely.js';
import { sql } from 'kysely';

export interface CreateAlertInput {
  organizationId: string;
  alertType: 'anomaly' | 'opportunity' | 'anniversary' | 'milestone';
  severity: 'info' | 'warning' | 'critical';
  title: string;
  description: string;
  entityType?: string;
  entityId?: string;
  suggestedAction?: Record<string, unknown>;
  expiresAt?: Date;
}

export interface AlertQueryOptions {
  unread?: boolean;
  limit?: number;
  offset?: number;
}

export async function getAlerts(orgId: string, opts: AlertQueryOptions = {}) {
  const { unread, limit = 20, offset = 0 } = opts;

  let query = db
    .selectFrom('donix_alerts')
    .selectAll()
    .where('organization_id', '=', orgId)
    .where('is_dismissed', '=', false)
    .orderBy('created_at', 'desc')
    .limit(limit)
    .offset(offset);

  if (unread) {
    query = query.where('is_read', '=', false);
  }

  return query.execute();
}

export async function getUnreadCount(orgId: string): Promise<number> {
  const result = await db
    .selectFrom('donix_alerts')
    .select(sql<number>`count(*)::int`.as('count'))
    .where('organization_id', '=', orgId)
    .where('is_read', '=', false)
    .where('is_dismissed', '=', false)
    .executeTakeFirstOrThrow();

  return result.count;
}

export async function markRead(orgId: string, alertId: string) {
  return db
    .updateTable('donix_alerts')
    .set({ is_read: true })
    .where('id', '=', alertId)
    .where('organization_id', '=', orgId)
    .executeTakeFirst();
}

export async function dismissAlert(orgId: string, alertId: string) {
  return db
    .updateTable('donix_alerts')
    .set({ is_dismissed: true })
    .where('id', '=', alertId)
    .where('organization_id', '=', orgId)
    .executeTakeFirst();
}

export async function createAlert(data: CreateAlertInput) {
  const existing = await db
    .selectFrom('donix_alerts')
    .select('id')
    .where('organization_id', '=', data.organizationId)
    .where('alert_type', '=', data.alertType)
    .where('is_dismissed', '=', false)
    .where('created_at', '>', sql<Date>`now() - interval '24 hours'`)
    .$if(!!data.entityType, (qb) => qb.where('entity_type', '=', data.entityType!))
    .$if(!!data.entityId, (qb) => qb.where('entity_id', '=', data.entityId!))
    .executeTakeFirst();

  if (existing) return existing;

  return db
    .insertInto('donix_alerts')
    .values({
      organization_id: data.organizationId,
      alert_type: data.alertType,
      severity: data.severity,
      title: data.title,
      description: data.description,
      entity_type: data.entityType ?? null,
      entity_id: data.entityId ?? null,
      suggested_action: data.suggestedAction ?? null,
      expires_at: data.expiresAt ?? null,
    })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function cleanExpiredAlerts() {
  const result = await db
    .deleteFrom('donix_alerts')
    .where((eb) =>
      eb.or([
        eb('created_at', '<', sql<Date>`now() - interval '30 days'`),
        eb.and([eb('expires_at', 'is not', null), eb('expires_at', '<', sql<Date>`now()`)]),
      ])
    )
    .executeTakeFirst();

  return { deleted: Number(result.numDeletedRows) };
}
