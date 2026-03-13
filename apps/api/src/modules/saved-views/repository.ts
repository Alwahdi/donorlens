import { db } from '../../infrastructure/database/kysely.js';

export async function findByModule(userId: string, orgId: string, module: string) {
  return db
    .selectFrom('saved_views')
    .where((eb) =>
      eb.or([
        eb.and([
          eb('user_id', '=', userId),
          eb('organization_id', '=', orgId),
          eb('module', '=', module),
        ]),
        eb.and([
          eb('organization_id', '=', orgId),
          eb('module', '=', module),
          eb('is_shared', '=', true),
        ]),
      ])
    )
    .selectAll()
    .orderBy('sort_order', 'asc')
    .orderBy('created_at', 'asc')
    .execute();
}

export async function findById(id: string, orgId: string) {
  return db
    .selectFrom('saved_views')
    .where('id', '=', id)
    .where('organization_id', '=', orgId)
    .selectAll()
    .executeTakeFirst();
}

export async function create(
  userId: string,
  orgId: string,
  data: {
    module: string;
    name: string;
    description?: string | null;
    state: Record<string, unknown>;
    isShared?: boolean;
    icon?: string | null;
    color?: string | null;
  }
) {
  return db
    .insertInto('saved_views')
    .values({
      user_id: userId,
      organization_id: orgId,
      module: data.module,
      name: data.name,
      description: data.description ?? null,
      state: JSON.stringify(data.state),
      is_shared: data.isShared ?? false,
      icon: data.icon ?? null,
      color: data.color ?? null,
    })
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function update(
  id: string,
  orgId: string,
  data: {
    name?: string;
    description?: string | null;
    state?: Record<string, unknown>;
    isShared?: boolean;
    isDefault?: boolean;
    icon?: string | null;
    color?: string | null;
    sortOrder?: number;
  }
) {
  const updateSet: Record<string, unknown> = { updated_at: new Date() };
  if (data.name !== undefined) updateSet.name = data.name;
  if (data.description !== undefined) updateSet.description = data.description;
  if (data.state !== undefined) updateSet.state = JSON.stringify(data.state);
  if (data.isShared !== undefined) updateSet.is_shared = data.isShared;
  if (data.isDefault !== undefined) updateSet.is_default = data.isDefault;
  if (data.icon !== undefined) updateSet.icon = data.icon;
  if (data.color !== undefined) updateSet.color = data.color;
  if (data.sortOrder !== undefined) updateSet.sort_order = data.sortOrder;

  return db
    .updateTable('saved_views')
    .set(updateSet)
    .where('id', '=', id)
    .where('organization_id', '=', orgId)
    .returningAll()
    .executeTakeFirstOrThrow();
}

export async function remove(id: string, orgId: string) {
  return db
    .deleteFrom('saved_views')
    .where('id', '=', id)
    .where('organization_id', '=', orgId)
    .executeTakeFirst();
}

export async function clearDefaultForModule(userId: string, orgId: string, module: string) {
  return db
    .updateTable('saved_views')
    .set({ is_default: false, updated_at: new Date() })
    .where('user_id', '=', userId)
    .where('organization_id', '=', orgId)
    .where('module', '=', module)
    .where('is_default', '=', true)
    .execute();
}

export async function reorder(viewIds: string[], orgId: string) {
  for (let i = 0; i < viewIds.length; i++) {
    await db
      .updateTable('saved_views')
      .set({ sort_order: i, updated_at: new Date() })
      .where('id', '=', viewIds[i]!)
      .where('organization_id', '=', orgId)
      .execute();
  }
}
