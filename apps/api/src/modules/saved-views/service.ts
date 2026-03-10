import * as repo from './repository.js';
import type { SavedView } from './types.js';
import type { CreateViewInput, UpdateViewInput } from './validation.js';

function rowToView(row: any): SavedView {
  return {
    id: row.id,
    userId: row.userId ?? row.user_id,
    organizationId: row.organizationId ?? row.organization_id,
    module: row.module,
    name: row.name,
    description: row.description,
    state: typeof row.state === 'string' ? JSON.parse(row.state) : row.state,
    isDefault: row.isDefault ?? row.is_default ?? false,
    isShared: row.isShared ?? row.is_shared ?? false,
    icon: row.icon,
    color: row.color,
    sortOrder: row.sortOrder ?? row.sort_order ?? 0,
    createdAt: row.createdAt ?? row.created_at,
    updatedAt: row.updatedAt ?? row.updated_at,
  };
}

export async function listViews(
  userId: string,
  orgId: string,
  module: string
): Promise<SavedView[]> {
  const rows = await repo.findByModule(userId, orgId, module);
  return rows.map(rowToView);
}

export async function createView(
  userId: string,
  orgId: string,
  input: CreateViewInput
): Promise<SavedView> {
  const row = await repo.create(userId, orgId, {
    module: input.module,
    name: input.name,
    description: input.description ?? null,
    state: input.state,
    isShared: input.isShared,
    icon: input.icon ?? null,
    color: input.color ?? null,
  });
  return rowToView(row);
}

export async function updateView(
  userId: string,
  orgId: string,
  viewId: string,
  input: UpdateViewInput
): Promise<SavedView> {
  const existing = await repo.findById(viewId);
  if (!existing) throw new Error('View not found');

  const ownerId = (existing as any).userId ?? (existing as any).user_id;
  const existingOrgId = (existing as any).organizationId ?? (existing as any).organization_id;
  if (ownerId !== userId || existingOrgId !== orgId) {
    throw new Error('View not found');
  }

  if (input.isDefault) {
    await repo.clearDefaultForModule(userId, orgId, (existing as any).module);
  }

  const row = await repo.update(viewId, {
    name: input.name,
    description: input.description,
    state: input.state as Record<string, unknown> | undefined,
    isShared: input.isShared,
    isDefault: input.isDefault,
    icon: input.icon,
    color: input.color,
    sortOrder: input.sortOrder,
  });
  return rowToView(row);
}

export async function deleteView(userId: string, orgId: string, viewId: string): Promise<void> {
  const existing = await repo.findById(viewId);
  if (!existing) throw new Error('View not found');

  const ownerId = (existing as any).userId ?? (existing as any).user_id;
  const existingOrgId = (existing as any).organizationId ?? (existing as any).organization_id;
  if (ownerId !== userId || existingOrgId !== orgId) {
    throw new Error('View not found');
  }

  await repo.remove(viewId);
}

export async function reorderViews(
  userId: string,
  orgId: string,
  module: string,
  viewIds: string[]
): Promise<SavedView[]> {
  await repo.reorder(viewIds);
  return listViews(userId, orgId, module);
}
