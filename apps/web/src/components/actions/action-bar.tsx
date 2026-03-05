'use client';

import { useActions } from '@/lib/actions/use-actions';
import { ActionGroup } from './action-group';
import type { ModuleCapabilities, ActionDeps, ActionScope } from '@/lib/actions/types';

interface ActionBarProps<T> {
  capabilities: ModuleCapabilities<T>;
  context?: T;
  deps: ActionDeps;
  scope?: ActionScope;
}

export function ActionBar<T>({ capabilities, context, deps, scope }: ActionBarProps<T>) {
  const { groups } = useActions(capabilities, { scope, context });

  const normalGroups = groups.filter((g) => g.intent !== 'destructive');
  const destructiveGroups = groups.filter((g) => g.intent === 'destructive');

  return (
    <div className="flex items-center gap-2">
      {normalGroups.map((group) => (
        <ActionGroup key={group.id} group={group} context={context} deps={deps} />
      ))}
      {destructiveGroups.length > 0 && (
        <div className="ml-auto flex items-center gap-2">
          {destructiveGroups.map((group) => (
            <ActionGroup key={group.id} group={group} context={context} deps={deps} />
          ))}
        </div>
      )}
    </div>
  );
}
