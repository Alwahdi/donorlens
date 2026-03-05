'use client';

import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@dl/ui/components/ui/dropdown-menu';
import { cn } from '@dl/ui/lib/utils';
import type { CapabilityAction, ActionDeps } from '@/lib/actions/types';

interface ActionMenuProps<T> {
  actions: CapabilityAction<T>[];
  context: T;
  deps: ActionDeps;
}

export function ActionMenu<T>({ actions, context, deps }: ActionMenuProps<T>) {
  const destructive = actions.filter((a) => a.variant === 'destructive');
  const normal = actions.filter((a) => a.variant !== 'destructive');

  return (
    <>
      {normal.map((action) => {
        const Icon = action.icon;
        const disabled = action.isDisabled?.(context) ?? false;
        return (
          <DropdownMenuItem
            key={action.id}
            disabled={disabled}
            onClick={() => action.execute(context, deps)}
          >
            <Icon className="mr-2 h-3.5 w-3.5" />
            {action.label}
          </DropdownMenuItem>
        );
      })}
      {destructive.length > 0 && normal.length > 0 && <DropdownMenuSeparator />}
      {destructive.map((action) => {
        const Icon = action.icon;
        const disabled = action.isDisabled?.(context) ?? false;
        return (
          <DropdownMenuItem
            key={action.id}
            disabled={disabled}
            className={cn('text-destructive focus:text-destructive')}
            onClick={() => action.execute(context, deps)}
          >
            <Icon className="mr-2 h-3.5 w-3.5" />
            {action.label}
          </DropdownMenuItem>
        );
      })}
    </>
  );
}
