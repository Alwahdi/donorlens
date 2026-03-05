'use client';

import { Button } from '@dl/ui/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@dl/ui/components/ui/dropdown-menu';
import { ChevronDown } from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import type { ActionGroup as ActionGroupType, ActionDeps } from '@/lib/actions/types';

interface ActionGroupProps<T> {
  group: ActionGroupType<T>;
  context?: T;
  deps: ActionDeps;
  size?: 'sm' | 'default';
}

export function ActionGroup<T>({ group, context, deps, size = 'sm' }: ActionGroupProps<T>) {
  const actions = group.actions.filter((a) => {
    if (context !== undefined && a.isAvailable && !a.isAvailable(context)) return false;
    return true;
  });

  if (actions.length === 0) return null;

  if (actions.length === 1) {
    const action = actions[0]!;
    const Icon = action.icon;
    const isDestructive = action.variant === 'destructive';
    return (
      <Button
        size={size}
        variant={isDestructive ? 'destructive' : 'outline'}
        disabled={context !== undefined && action.isDisabled?.(context)}
        onClick={() => action.execute(context as T, deps)}
      >
        <Icon className="mr-1.5 h-3.5 w-3.5" />
        {action.label}
      </Button>
    );
  }

  const isDestructive = group.intent === 'destructive';
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size={size} variant={isDestructive ? 'destructive' : 'outline'}>
          {group.label}
          <ChevronDown className="ml-1.5 h-3 w-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {actions.map((action) => {
          const Icon = action.icon;
          const disabled = context !== undefined && (action.isDisabled?.(context) ?? false);
          return (
            <DropdownMenuItem
              key={action.id}
              disabled={disabled}
              className={cn(action.variant === 'destructive' && 'text-destructive focus:text-destructive')}
              onClick={() => action.execute(context as T, deps)}
            >
              <Icon className="mr-2 h-3.5 w-3.5" />
              {action.label}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
