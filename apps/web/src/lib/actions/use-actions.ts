'use client';

import { useMemo } from 'react';
import { usePermissions } from '@/hooks/usePermissions';
import type {
  ModuleCapabilities,
  ActionGroup,
  CapabilityAction,
  ActionIntent,
  ActionScope,
  ActionDeps,
} from './types';
import type { ActionDef, BulkActionDef } from '@dl/ui/components/ui';
import type { CommandAction } from '@/components/command-palette/types';

interface UseActionsOptions<T> {
  scope?: ActionScope;
  context?: T;
}

interface UseActionsResult<T> {
  groups: ActionGroup<T>[];
  flat: CapabilityAction<T>[];
  byIntent: Record<ActionIntent, CapabilityAction<T>[]>;
  forRow: (deps: ActionDeps) => ActionDef<T>[];
  forBulk: (deps: ActionDeps) => BulkActionDef<T>[];
  forCommandPalette: (deps: ActionDeps) => CommandAction[];
}

function filterActions<T>(
  actions: CapabilityAction<T>[],
  can: (p: any) => boolean,
  scope?: ActionScope,
  context?: T
): CapabilityAction<T>[] {
  return actions.filter((a) => {
    if (a.permission && !can(a.permission)) return false;
    if (scope && a.scope !== scope && a.scope !== 'global') return false;
    if (context !== undefined && a.isAvailable && !a.isAvailable(context)) return false;
    return true;
  });
}

export function useActions<T>(
  capabilities: ModuleCapabilities<T>,
  options?: UseActionsOptions<T>
): UseActionsResult<T> {
  const { can } = usePermissions();
  const scope = options?.scope;
  const context = options?.context;

  return useMemo(() => {
    const groups: ActionGroup<T>[] = capabilities.groups
      .map((g) => ({
        ...g,
        actions: filterActions(g.actions, can, scope, context),
      }))
      .filter((g) => g.actions.length > 0);

    const flat = groups.flatMap((g) => g.actions);

    const byIntent = {} as Record<ActionIntent, CapabilityAction<T>[]>;
    for (const a of flat) {
      (byIntent[a.intent] ??= []).push(a);
    }

    const forRow = (deps: ActionDeps): ActionDef<T>[] =>
      capabilities.groups
        .flatMap((g) => g.actions)
        .filter((a) => a.scope === 'single')
        .filter((a) => !a.permission || can(a.permission))
        .map((a) => ({
          id: a.id,
          label: a.label,
          icon: a.icon,
          shortcut: a.shortcut,
          variant: a.variant,
          isAvailable: a.isAvailable,
          isDisabled: a.isDisabled,
          confirm: a.confirm
            ? {
                title: a.confirm.title,
                description:
                  typeof a.confirm.description === 'function'
                    ? (a.confirm.description as (row: T) => string)
                    : a.confirm.description,
              }
            : undefined,
          onAction: (row: T) => a.execute(row, deps),
        }));

    const forBulk = (deps: ActionDeps): BulkActionDef<T>[] => {
      if (!capabilities.bulkGroups) return [];
      return capabilities.bulkGroups
        .flatMap((g) => g.actions)
        .filter((a) => !a.permission || can(a.permission))
        .map((a) => ({
          id: a.id,
          label: a.label,
          icon: a.icon,
          variant: a.variant,
          confirm: a.confirm
            ? {
                title: a.confirm.title,
                description:
                  typeof a.confirm.description === 'function'
                    ? (a.confirm.description as (ctx: T[]) => string)
                    : a.confirm.description,
              }
            : undefined,
          onAction: (rows: T[]) => (a as CapabilityAction<T[]>).execute(rows, deps),
        }));
    };

    const forCommandPalette = (deps: ActionDeps): CommandAction[] =>
      flat
        .filter((a) => a.keywords && a.keywords.length > 0)
        .map((a) => ({
          id: `${capabilities.module}-${a.id}`,
          label: a.label,
          description: `${a.label} ${capabilities.entityLabel}`,
          keywords: a.keywords ?? [],
          icon: a.icon,
          section: 'actions' as const,
          shortcut: a.shortcut,
          onSelect: () => a.execute(undefined as T, deps),
        }));

    return { groups, flat, byIntent, forRow, forBulk, forCommandPalette };
  }, [capabilities, can, scope, context]);
}
