import { db } from '../../../infrastructure/database/kysely.js';
import { sql } from 'kysely';

export async function getPreferences(organizationId: string) {
  return (db.selectFrom('ai_org_preferences' as any) as any)
    .where('organization_id', '=', organizationId)
    .selectAll()
    .execute();
}

export async function getPreference(organizationId: string, key: string) {
  return (
    (db.selectFrom('ai_org_preferences' as any) as any)
      .where('organization_id', '=', organizationId)
      .where('preference_key', '=', key)
      .selectAll()
      .executeTakeFirst() ?? null
  );
}

export async function upsertPreference(
  organizationId: string,
  key: string,
  value: Record<string, any>,
  source: string,
  confidence: number = 0.5
) {
  return (db.insertInto('ai_org_preferences' as any) as any)
    .values({
      organization_id: organizationId,
      preference_key: key,
      preference_value: JSON.stringify(value),
      source,
      confidence,
    })
    .onConflict((oc: any) =>
      oc.columns(['organization_id', 'preference_key']).doUpdateSet({
        preference_value: JSON.stringify(value),
        source,
        confidence,
        updated_at: sql`now()`,
      })
    )
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function deletePreference(organizationId: string, key: string) {
  return (db.deleteFrom('ai_org_preferences' as any) as any)
    .where('organization_id', '=', organizationId)
    .where('preference_key', '=', key)
    .execute();
}
