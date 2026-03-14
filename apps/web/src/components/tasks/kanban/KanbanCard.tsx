'use client';

import { useState, useRef, useCallback } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  MoreHorizontal,
  Pencil,
  Trash2,
  GripVertical,
  X,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Button,
} from '@dl/ui/components/ui';
import { Input } from '@dl/ui/components/ui/input';
import { Calendar } from '@dl/ui/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@dl/ui/components/ui/popover';
import { cn } from '@dl/ui/lib/utils';
import { formatShortDate } from '@/lib/format';
import type { Task, TaskPriority, UpdateTaskInput } from '@dl/api';
import { PRIORITY_CONFIG } from '../TaskCard';

const PRIORITY_OPTIONS: TaskPriority[] = ['low', 'medium', 'high', 'urgent'];

interface KanbanCardProps {
  task: Task;
  isOverlay?: boolean;
  onEdit?: (task: Task) => void;
  onComplete?: (task: Task) => void;
  onDelete?: (task: Task) => void;
  onInlineUpdate?: (taskId: string, data: UpdateTaskInput) => Promise<void>;
}

export function KanbanCard({
  task,
  isOverlay,
  onEdit,
  onComplete,
  onDelete,
  onInlineUpdate,
}: KanbanCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { type: 'task', status: task.status },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const [editingTitle, setEditingTitle] = useState(false);
  const [title, setTitle] = useState(task.title);
  const [priorityOpen, setPriorityOpen] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
  const cancelledRef = useRef(false);

  const priority = PRIORITY_CONFIG[task.priority] ?? PRIORITY_CONFIG.medium;
  const isOverdue =
    task.dueDate &&
    new Date(task.dueDate) < new Date() &&
    task.status !== 'completed' &&
    task.status !== 'canceled';
  const isCompleted = task.status === 'completed';

  const saveTitle = useCallback(() => {
    const trimmed = title.trim();
    if (trimmed && trimmed !== task.title) {
      onInlineUpdate?.(task.id, { title: trimmed });
    } else {
      setTitle(task.title);
    }
    setEditingTitle(false);
  }, [title, task.id, task.title, onInlineUpdate]);

  const handleTitleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      saveTitle();
    } else if (e.key === 'Escape') {
      cancelledRef.current = true;
      setTitle(task.title);
      setEditingTitle(false);
    }
  };

  const handleTitleBlur = () => {
    if (cancelledRef.current) {
      cancelledRef.current = false;
      return;
    }
    saveTitle();
  };

  const handlePrioritySelect = (p: TaskPriority) => {
    setPriorityOpen(false);
    if (p !== task.priority) {
      onInlineUpdate?.(task.id, { priority: p });
    }
  };

  const handleDateSelect = (date: Date | undefined) => {
    setDateOpen(false);
    onInlineUpdate?.(task.id, { dueDate: date ? date.toISOString() : undefined });
  };

  const handleClearDate = () => {
    setDateOpen(false);
    onInlineUpdate?.(task.id, { dueDate: undefined });
  };

  if (isOverlay) {
    return (
      <div className="rounded-lg border border-border/60 bg-card p-3 shadow-lg ring-2 ring-primary/20 rotate-[2deg]">
        <div className="flex items-start gap-2">
          <GripVertical className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground/40" />
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-semibold text-foreground leading-tight line-clamp-2">
              {task.title}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1">
              <span
                className={cn(
                  'inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium',
                  priority.class
                )}
              >
                {priority.label}
              </span>
            </div>
            {task.dueDate && (
              <div
                className={cn(
                  'mt-2 flex items-center gap-1 text-[11px]',
                  isOverdue ? 'text-red-500 font-medium' : 'text-muted-foreground'
                )}
              >
                <CalendarIcon className="h-3 w-3" />
                {isOverdue ? 'Overdue: ' : 'Due '}
                {formatShortDate(task.dueDate)}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'group rounded-lg border border-border/60 bg-card p-3 transition-all',
        isDragging && 'opacity-40',
        !isDragging && 'hover:border-border hover:shadow-sm',
        isCompleted && 'opacity-60'
      )}
    >
      <div className="flex items-start gap-2">
        <button
          {...attributes}
          {...listeners}
          className="mt-0.5 shrink-0 cursor-grab text-muted-foreground/40 hover:text-muted-foreground active:cursor-grabbing"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-1">
            {editingTitle ? (
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onKeyDown={handleTitleKeyDown}
                onBlur={handleTitleBlur}
                autoFocus
                className="h-auto border-0 bg-transparent px-0 py-0 text-[13px] font-semibold shadow-none focus-visible:ring-0 leading-tight"
              />
            ) : (
              <button
                type="button"
                className={cn(
                  'text-left text-[13px] font-semibold text-foreground leading-tight line-clamp-2',
                  isCompleted && 'line-through'
                )}
                onClick={() => !isCompleted && setEditingTitle(true)}
              >
                {task.title}
              </button>
            )}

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
                <DropdownMenuItem onClick={() => onEdit?.(task)}>
                  <Pencil className="mr-2 h-3.5 w-3.5" />
                  Edit details
                </DropdownMenuItem>
                {!isCompleted && (
                  <DropdownMenuItem onClick={() => onComplete?.(task)}>
                    <CheckCircle2 className="mr-2 h-3.5 w-3.5" />
                    Complete
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onClick={() => onDelete?.(task)}
                >
                  <Trash2 className="mr-2 h-3.5 w-3.5" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1">
            {/* Priority — click to change */}
            <Popover open={priorityOpen} onOpenChange={setPriorityOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className={cn(
                    'inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium transition-colors',
                    priority.class
                  )}
                >
                  {priority.label}
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-28 p-1" align="start">
                {PRIORITY_OPTIONS.map((p) => {
                  const cfg = PRIORITY_CONFIG[p];
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => handlePrioritySelect(p)}
                      className={cn(
                        'flex w-full items-center gap-1.5 rounded px-2 py-1 text-[12px] font-medium hover:bg-muted/60',
                        task.priority === p && 'bg-muted'
                      )}
                    >
                      <span
                        className={cn('h-2 w-2 rounded-full', {
                          'bg-slate-500': p === 'low',
                          'bg-sky-500': p === 'medium',
                          'bg-amber-500': p === 'high',
                          'bg-red-500': p === 'urgent',
                        })}
                      />
                      {cfg.label}
                    </button>
                  );
                })}
              </PopoverContent>
            </Popover>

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

          {/* Due date — click to change */}
          <Popover open={dateOpen} onOpenChange={setDateOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                className={cn(
                  'mt-2 flex items-center gap-1 text-[11px] rounded px-1 py-0.5 -ml-1 transition-colors hover:bg-muted/60',
                  isOverdue ? 'text-red-500 font-medium' : 'text-muted-foreground',
                  !task.dueDate && 'opacity-0 group-hover:opacity-60'
                )}
              >
                <CalendarIcon className="h-3 w-3" />
                {task.dueDate
                  ? `${isOverdue ? 'Overdue: ' : 'Due '}${formatShortDate(task.dueDate)}`
                  : 'Set date'}
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={task.dueDate ? new Date(task.dueDate) : undefined}
                onSelect={handleDateSelect}
                autoFocus
              />
              {task.dueDate && (
                <div className="border-t px-3 py-2">
                  <button
                    type="button"
                    onClick={handleClearDate}
                    className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3 w-3" />
                    Clear date
                  </button>
                </div>
              )}
            </PopoverContent>
          </Popover>
        </div>
      </div>
    </div>
  );
}
