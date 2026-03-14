'use client';

import {
  Calendar,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Zap,
  Bot,
  Cog,
  MoreHorizontal,
  Pencil,
  Trash2,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Button,
} from '@dl/ui/components/ui';
import { cn } from '@dl/ui/lib/utils';
import { formatShortDate } from '@/lib/format';
import type { Task, TaskPriority, TaskSource } from '@dl/api';

export const PRIORITY_CONFIG: Record<
  TaskPriority,
  { label: string; class: string; icon: React.ElementType }
> = {
  low: {
    label: 'Low',
    class: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
    icon: Clock,
  },
  medium: {
    label: 'Medium',
    class: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20',
    icon: Clock,
  },
  high: {
    label: 'High',
    class: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
    icon: AlertTriangle,
  },
  urgent: {
    label: 'Urgent',
    class: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20',
    icon: Zap,
  },
};

export const SOURCE_CONFIG: Record<TaskSource, { label: string; icon: React.ElementType }> = {
  manual: { label: 'Manual', icon: Clock },
  ai: { label: 'AI', icon: Bot },
  automation: { label: 'Auto', icon: Cog },
  system: { label: 'System', icon: Cog },
};

interface TaskCardProps {
  task: Task;
  onClick?: (task: Task) => void;
  onComplete?: (task: Task) => void;
  onEdit?: (task: Task) => void;
  onDelete?: (task: Task) => void;
}

export function TaskCard({ task, onClick, onComplete, onEdit, onDelete }: TaskCardProps) {
  const priority = PRIORITY_CONFIG[task.priority] ?? PRIORITY_CONFIG.medium;
  const source = SOURCE_CONFIG[task.source] ?? SOURCE_CONFIG.manual;
  const isOverdue =
    task.dueDate &&
    new Date(task.dueDate) < new Date() &&
    task.status !== 'completed' &&
    task.status !== 'canceled';
  const showActions = onEdit || onDelete;

  return (
    <div
      className={cn(
        'group rounded-lg border border-border/60 bg-card p-3.5 transition-colors cursor-pointer',
        'hover:border-border hover:shadow-sm',
        task.status === 'completed' && 'opacity-60'
      )}
      onClick={() => onClick?.(task)}
    >
      <div className="flex items-start gap-2.5">
        <button
          type="button"
          className={cn(
            'mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border transition-colors',
            task.status === 'completed'
              ? 'border-emerald-500 bg-emerald-500 text-white'
              : 'border-border hover:border-primary hover:bg-primary/10'
          )}
          onClick={(e) => {
            e.stopPropagation();
            if (task.status !== 'completed') onComplete?.(task);
          }}
        >
          {task.status === 'completed' && <CheckCircle2 className="h-3 w-3" />}
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-1">
            <p
              className={cn(
                'text-[13px] font-semibold text-foreground leading-tight',
                task.status === 'completed' && 'line-through'
              )}
            >
              {task.title}
            </p>

            {showActions && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-5 w-5 p-0 opacity-0 group-hover:opacity-100 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <MoreHorizontal className="h-3.5 w-3.5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-36">
                  {onEdit && (
                    <DropdownMenuItem
                      onClick={(e) => {
                        e.stopPropagation();
                        onEdit(task);
                      }}
                    >
                      <Pencil className="mr-2 h-3.5 w-3.5" />
                      Edit
                    </DropdownMenuItem>
                  )}
                  {task.status !== 'completed' && onComplete && (
                    <DropdownMenuItem
                      onClick={(e) => {
                        e.stopPropagation();
                        onComplete(task);
                      }}
                    >
                      <CheckCircle2 className="mr-2 h-3.5 w-3.5" />
                      Complete
                    </DropdownMenuItem>
                  )}
                  {onDelete && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-destructive focus:text-destructive"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDelete(task);
                        }}
                      >
                        <Trash2 className="mr-2 h-3.5 w-3.5" />
                        Delete
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium',
                priority.class
              )}
            >
              {priority.label}
            </span>

            {task.source !== 'manual' && (
              <span className="inline-flex items-center gap-1 rounded-md border border-border/60 bg-muted/50 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                <source.icon className="h-2.5 w-2.5" />
                {source.label}
              </span>
            )}

            {task.tags.slice(0, 2).map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center rounded-md border border-border/60 bg-muted/30 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
              >
                {tag}
              </span>
            ))}
            {task.tags.length > 2 && (
              <span className="text-[10px] text-muted-foreground">+{task.tags.length - 2}</span>
            )}
          </div>

          {task.dueDate && (
            <div
              className={cn(
                'mt-2 flex items-center gap-1 text-[11px]',
                isOverdue ? 'text-red-500 font-medium' : 'text-muted-foreground'
              )}
            >
              <Calendar className="h-3 w-3" />
              {isOverdue ? 'Overdue: ' : 'Due '}
              {formatShortDate(task.dueDate)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
