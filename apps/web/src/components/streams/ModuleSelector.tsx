'use client';

import { cn } from '@/lib/utils';
import { useStreams } from '@/hooks/useStreams';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@dl/ui/components/ui/dropdown-menu';
import { MODULES, type Module, type ModuleAction } from './ModuleActionMenu';

interface ModuleSelectorProps {
  // eslint-disable-next-line no-unused-vars
  onActionSelect: (module: Module, action: ModuleAction) => void;
}

const CATEGORY_LABELS: Record<ModuleAction['category'], string> = {
  view: 'VIEW',
  do: 'DO',
  create: 'CREATE',
};

function groupByCategory(actions: ModuleAction[]) {
  const groups: Partial<Record<ModuleAction['category'], ModuleAction[]>> = {};
  for (const action of actions) {
    (groups[action.category] ??= []).push(action);
  }
  return groups;
}

export function ModuleSelector({ onActionSelect }: ModuleSelectorProps) {
  const { activeStream } = useStreams();
  const activeModuleId = activeStream?.moduleContext?.module;

  return (
    <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
      {MODULES.map((mod) => {
        const Icon = mod.icon;
        const isActive = activeModuleId === mod.id;
        const groups = groupByCategory(mod.actions);

        return (
          <DropdownMenu key={mod.id}>
            <DropdownMenuTrigger asChild>
              <button
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5',
                  'text-[12px] font-medium transition-colors duration-100',
                  'outline-none focus-visible:ring-1 focus-visible:ring-primary/40',
                  isActive
                    ? 'bg-primary/10 text-primary'
                    : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {mod.label}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              {(['view', 'do', 'create'] as const).map((cat, catIdx) => {
                const items = groups[cat];
                if (!items?.length) return null;
                return (
                  <div key={cat}>
                    {catIdx > 0 &&
                    groups[(['view', 'do', 'create'] as const)[catIdx - 1]]?.length ? (
                      <DropdownMenuSeparator />
                    ) : null}
                    <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground/60">
                      {CATEGORY_LABELS[cat]}
                    </DropdownMenuLabel>
                    {items.map((action) => (
                      <DropdownMenuItem
                        key={action.id}
                        onClick={() => onActionSelect(mod, action)}
                        className="text-[12px] cursor-pointer"
                      >
                        {action.label}
                      </DropdownMenuItem>
                    ))}
                  </div>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      })}
    </div>
  );
}
