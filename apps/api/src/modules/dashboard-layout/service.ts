import * as repo from './repository.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { DEFAULT_LAYOUT, BUILT_IN_TEMPLATES } from './types.js';
import type { WidgetInstance, DashboardLayout, DashboardTemplate } from './types.js';

function layoutCacheKey(userId: string, organizationId: string) {
  return `dashboard:layout:${userId}:${organizationId}`;
}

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

function rowToTemplate(row: any): DashboardTemplate {
  const layout = rowToLayout(row);
  const rawName = layout.name.replace(/^template:/, '');
  const description =
    typeof layout.globalFilters === 'object' && layout.globalFilters !== null
      ? ((layout.globalFilters as any).description ?? '')
      : '';
  return {
    id: layout.id,
    name: rawName,
    description,
    category: 'custom',
    widgets: layout.widgets,
    isBuiltIn: false,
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
  await cache.delete(layoutCacheKey(userId, organizationId));
  return rowToLayout(row);
}

export async function resetToDefault(
  userId: string,
  organizationId: string
): Promise<DashboardLayout> {
  await repo.deleteLayout(userId, organizationId);
  await cache.delete(layoutCacheKey(userId, organizationId));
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

// ─── Templates ──────────────────────────────────────────────────────────────

export async function listTemplates(
  userId: string,
  organizationId: string
): Promise<DashboardTemplate[]> {
  const userRows = await repo.findUserTemplates(userId, organizationId);
  const custom = userRows.map(rowToTemplate);
  return [...BUILT_IN_TEMPLATES, ...custom];
}

export async function saveAsTemplate(
  userId: string,
  organizationId: string,
  name: string,
  description: string
): Promise<DashboardTemplate> {
  const currentLayout = await getLayout(userId, organizationId);
  const row = await repo.saveTemplate(
    userId,
    organizationId,
    name,
    description,
    currentLayout.widgets
  );
  return rowToTemplate(row);
}

export async function deleteTemplate(
  userId: string,
  organizationId: string,
  name: string
): Promise<void> {
  await repo.deleteTemplate(userId, organizationId, name);
}

export async function applyTemplate(
  userId: string,
  organizationId: string,
  templateId: string
): Promise<DashboardLayout> {
  // Check built-in templates first
  const builtIn = BUILT_IN_TEMPLATES.find((t) => t.id === templateId);
  if (builtIn) {
    return saveLayout(userId, organizationId, builtIn.widgets, {});
  }

  // Check user templates (templateId is the DB row id)
  const userTemplates = await repo.findUserTemplates(userId, organizationId);
  const found = userTemplates.find((r: any) => (r.id ?? (r as any).template_id) === templateId);
  if (found) {
    const template = rowToTemplate(found);
    return saveLayout(userId, organizationId, template.widgets, {});
  }

  throw new Error('Template not found');
}
