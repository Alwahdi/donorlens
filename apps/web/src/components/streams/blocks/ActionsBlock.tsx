'use client';

import { Check, Loader2 } from 'lucide-react';
import { Button } from '@dl/ui/components/ui/button';
import { cn } from '@/lib/utils';

export interface ActionItem {
  id: string;
  label: string;
  description?: string;
  status: 'pending' | 'running' | 'done' | 'skipped';
  onRun: () => void;
}

interface ActionsBlockProps {
  title?: string;
  actions: ActionItem[];
}

export function ActionsBlock({ title, actions }: ActionsBlockProps) {
  return (
    <div>
      {title && (
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {title}
        </p>
      )}
      <div className="divide-y divide-border/40">
        {actions.map((action) => (
          <div key={action.id} className="flex items-center gap-3 py-2">
            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  'text-[13px]',
                  action.status === 'done'
                    ? 'text-muted-foreground line-through'
                    : action.status === 'skipped'
                      ? 'text-muted-foreground'
                      : 'text-foreground'
                )}
              >
                {action.label}
              </p>
              {action.description && (
                <p className="text-[11px] text-muted-foreground">{action.description}</p>
              )}
            </div>
            {action.status === 'done' ? (
              <Check className="h-4 w-4 shrink-0 text-emerald-500" />
            ) : action.status === 'running' ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
            ) : action.status === 'pending' ? (
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-[12px]"
                onClick={action.onRun}
              >
                Run
              </Button>
            ) : (
              <span className="text-[11px] text-muted-foreground">Skipped</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
