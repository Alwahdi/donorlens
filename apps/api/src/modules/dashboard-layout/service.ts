import * as repo from './repository.js';
import { DEFAULT_LAYOUT } from './types.js';
import type { WidgetInstance, DashboardLayout } from './types.js';

function rowToLayout(row: any): DashboardLayout {
  return {
    id: row.id,
    userId: row.userId ?? row.user_id,
    organizationId: row.organizationId ?? row.organization_id,
    name: row.name,
    widgets: typeof row.widgets === 'string' ? JSON.parse(row.widgets) : row.widgets,
    globalFilters:
      typeof row.globalFilters === 'string'
        ? JSON.parse(row.globalFilters)
        : (row.globalFilters ?? row.global_filters ?? {}),
    isDefault: row.isDefault ?? row.is_default ?? true,
    createdAt: row.createdAt ?? row.created_at,
    updatedAt: row.updatedAt ?? row.updated_at,
  };
}

export async function getLayout(userId: string, organizationId: string): Promise<DashboardLayout> {
  const row = await repo.findLayout(userId, organizationId);
  if (!row) {
    return {
      id: 'default',
      userId,
      organizationId,
      name: 'default',
      ...DEFAULT_LAYOUT,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }
  return rowToLayout(row);
}

export async function saveLayout(
  userId: string,
  organizationId: string,
  widgets: WidgetInstance[],
  globalFilters: Record<string, unknown>
): Promise<DashboardLayout> {
  const row = await repo.upsertLayout(userId, organizationId, widgets, globalFilters);
  return rowToLayout(row);
}

export async function resetToDefault(
  userId: string,
  organizationId: string
): Promise<DashboardLayout> {
  await repo.deleteLayout(userId, organizationId);
  return {
    id: 'default',
    userId,
    organizationId,
    name: 'default',
    ...DEFAULT_LAYOUT,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}
