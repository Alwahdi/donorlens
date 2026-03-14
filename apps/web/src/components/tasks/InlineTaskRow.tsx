'use client';

import { useState, useRef, useCallback } from 'react';
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  MoreHorizontal,
  Pencil,
  Trash2,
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
import { PRIORITY_CONFIG } from './TaskCard';
import { type LinkedEntity } from './EntityLinker';

const PRIORITY_OPTIONS: TaskPriority[] = ['low', 'medium', 'high', 'urgent'];

interface InlineTaskRowProps {
  task: Task;
  onInlineUpdate: (taskId: string, data: UpdateTaskInput) => Promise<void>;
  onComplete: (task: Task) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
}

export function InlineTaskRow({
  task,
  onInlineUpdate,
  onComplete,
  onEdit,
  onDelete,
}: InlineTaskRowProps) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(task.title);
  const [priorityOpen, setPriorityOpen] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
  const cancelledRef = useRef(false);

  const isOverdue =
    task.dueDate &&
    new Date(task.dueDate) < new Date() &&
    task.status !== 'completed' &&
    task.status !== 'canceled';
  const isCompleted = task.status === 'completed';
  const priority = PRIORITY_CONFIG[task.priority] ?? PRIORITY_CONFIG.medium;

  const saveTitle = useCallback(() => {
    const trimmed = title.trim();
    if (trimmed && trimmed !== task.title) {
      onInlineUpdate(task.id, { title: trimmed });
    } else {
      setTitle(task.title);
    }
    setEditing(false);
  }, [title, task.id, task.title, onInlineUpdate]);

  const handleTitleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      saveTitle();
    } else if (e.key === 'Escape') {
      cancelledRef.current = true;
      setTitle(task.title);
      setEditing(false);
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
      onInlineUpdate(task.id, { priority: p });
    }
  };

  const handleDateSelect = (date: Date | undefined) => {
    setDateOpen(false);
    onInlineUpdate(task.id, { dueDate: date ? date.toISOString() : undefined });
  };

  const handleClearDate = () => {
    setDateOpen(false);
    onInlineUpdate(task.id, { dueDate: undefined });
  };

  return (
    <div
      className={cn(
        'group flex items-center gap-2 rounded-md px-2 py-1.5 transition-colors hover:bg-muted/40',
        isCompleted && 'opacity-50'
      )}
    >
      {/* Checkbox */}
      <button
        type="button"
        className={cn(
          'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors',
          isCompleted
            ? 'border-emerald-500 bg-emerald-500 text-white'
            : 'border-border/80 hover:border-primary hover:bg-primary/10'
        )}
        onClick={() => !isCompleted && onComplete(task)}
      >
        {isCompleted && <CheckCircle2 className="h-2.5 w-2.5" />}
      </button>

      {/* Title */}
      <div className="flex-1 min-w-0">
        {editing ? (
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={handleTitleKeyDown}
            onBlur={handleTitleBlur}
            autoFocus
            className="h-6 border-0 bg-transparent px-0 py-0 text-[13px] font-medium shadow-none focus-visible:ring-0"
          />
        ) : (
          <button
            type="button"
            className={cn(
              'block w-full truncate text-left text-[13px] font-medium text-foreground',
              isCompleted && 'line-through text-muted-foreground'
            )}
            onClick={() => !isCompleted && setEditing(true)}
          >
            {task.title}
          </button>
        )}
      </div>

      {/* Priority badge */}
      <Popover open={priorityOpen} onOpenChange={setPriorityOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className={cn(
              'shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-medium transition-colors',
              priority.class
            )}
          >
            {priority.label}
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-28 p-1" align="end">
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

      {/* Due date */}
      <Popover open={dateOpen} onOpenChange={setDateOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className={cn(
              'shrink-0 flex items-center gap-1 text-[11px] transition-colors rounded px-1.5 py-0.5 hover:bg-muted/60',
              isOverdue ? 'text-red-500 font-medium' : 'text-muted-foreground',
              !task.dueDate && 'opacity-0 group-hover:opacity-60'
            )}
          >
            <CalendarIcon className="h-3 w-3" />
            {task.dueDate ? formatShortDate(task.dueDate) : 'Date'}
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="end">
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

      {/* Entity link */}
      <div className="hidden sm:block shrink-0">
        <EntityLinker
          compact
          value={
            task.contactId
              ? { type: 'donor', id: task.contactId, label: '' }
              : task.campaignId
                ? { type: 'campaign', id: task.campaignId, label: '' }
                : task.eventId
                  ? { type: 'event', id: task.eventId, label: '' }
                  : null
          }
          onChange={(entity) => {
            onInlineUpdate(task.id, {
              contactId: entity?.type === 'donor' ? entity.id : undefined,
              campaignId: entity?.type === 'campaign' ? entity.id : undefined,
              eventId: entity?.type === 'event' ? entity.id : undefined,
            });
          }}
        />
      </div>

      {/* Tags */}
      <div className="hidden sm:flex items-center gap-1 shrink-0">
        {task.tags.slice(0, 2).map((tag) => (
          <span
            key={tag}
            className="rounded-md border border-border/60 bg-muted/30 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
          >
            {tag}
          </span>
        ))}
        {task.tags.length > 2 && (
          <span className="text-[10px] text-muted-foreground">+{task.tags.length - 2}</span>
        )}
      </div>

      {/* Menu */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="h-5 w-5 p-0 opacity-0 group-hover:opacity-100 shrink-0"
          >
            <MoreHorizontal className="h-3.5 w-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-36">
          <DropdownMenuItem onClick={() => onEdit(task)}>
            <Pencil className="mr-2 h-3.5 w-3.5" />
            Edit details
          </DropdownMenuItem>
          {!isCompleted && (
            <DropdownMenuItem onClick={() => onComplete(task)}>
              <CheckCircle2 className="mr-2 h-3.5 w-3.5" />
              Complete
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="text-destructive focus:text-destructive"
            onClick={() => onDelete(task)}
          >
            <Trash2 className="mr-2 h-3.5 w-3.5" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
