import { db } from '../../infrastructure/database/kysely.js';
import type { WidgetInstance } from './types.js';

export async function findLayout(userId: string, organizationId: string) {
  return db
    .selectFrom('dashboard_layouts')
    .where('user_id', '=', userId)
    .where('organization_id', '=', organizationId)
    .where('name', '=', 'default')
    .selectAll()
    .executeTakeFirst();
}

export async function upsertLayout(
  userId: string,
  organizationId: string,
  widgets: WidgetInstance[],
  globalFilters: Record<string, unknown>
) {
  return db
    .insertInto('dashboard_layouts')
    .values({
      user_id: userId,
      organization_id: organizationId,
      name: 'default',
      widgets: JSON.stringify(widgets) as any,
      global_filters: JSON.stringify(globalFilters) as any,
      is_default: false,
    })
    .onConflict((oc) =>
      oc.columns(['user_id', 'organization_id', 'name']).doUpdateSet({
        widgets: JSON.stringify(widgets) as any,
        global_filters: JSON.stringify(globalFilters) as any,
        is_default: false,
        updated_at: new Date(),
      })
    )
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function deleteLayout(userId: string, organizationId: string) {
  return db
    .deleteFrom('dashboard_layouts')
    .where('user_id', '=', userId)
    .where('organization_id', '=', organizationId)
    .where('name', '=', 'default')
    .executeTakeFirst();
}

// ─── Templates (saved as named layouts) ─────────────────────────────────────

export async function findUserTemplates(userId: string, organizationId: string) {
  return db
    .selectFrom('dashboard_layouts')
    .where('user_id', '=', userId)
    .where('organization_id', '=', organizationId)
    .where('name', '!=', 'default')
    .selectAll()
    .orderBy('created_at', 'desc')
    .execute();
}

export async function saveTemplate(
  userId: string,
  organizationId: string,
  name: string,
  description: string,
  widgets: WidgetInstance[]
) {
  const templateName = `template:${name}`;
  return db
    .insertInto('dashboard_layouts')
    .values({
      user_id: userId,
      organization_id: organizationId,
      name: templateName,
      widgets: JSON.stringify(widgets) as any,
      global_filters: JSON.stringify({ description }) as any,
      is_default: false,
    })
    .onConflict((oc) =>
      oc.columns(['user_id', 'organization_id', 'name']).doUpdateSet({
        widgets: JSON.stringify(widgets) as any,
        global_filters: JSON.stringify({ description }) as any,
        is_default: false,
        updated_at: new Date(),
      })
    )
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function deleteTemplate(userId: string, organizationId: string, templateName: string) {
  return db
    .deleteFrom('dashboard_layouts')
    .where('user_id', '=', userId)
    .where('organization_id', '=', organizationId)
    .where('name', '=', `template:${templateName}`)
    .executeTakeFirst();
}
