'use client';

import { useState, useRef, useCallback } from 'react';
import { Plus, Calendar as CalendarIcon, X } from 'lucide-react';
import { Button } from '@dl/ui/components/ui';
import { Input } from '@dl/ui/components/ui/input';
import { Calendar } from '@dl/ui/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@dl/ui/components/ui/popover';
import { cn } from '@dl/ui/lib/utils';
import { toast } from 'sonner';
import { useTaskMutations, type TaskPriority, type TaskStatus } from '@dl/api';
import { PRIORITY_CONFIG } from './TaskCard';
import { EntityLinker, type LinkedEntity } from './EntityLinker';
import { formatShortDate } from '@/lib/format';

const PRIORITY_OPTIONS: TaskPriority[] = ['low', 'medium', 'high', 'urgent'];

interface InlineAddTaskProps {
  defaultStatus: TaskStatus;
}

export function InlineAddTask({ defaultStatus }: InlineAddTaskProps) {
  const [expanded, setExpanded] = useState(false);
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState<string>('');
  const [linkedEntity, setLinkedEntity] = useState<LinkedEntity | null>(null);
  const [priorityOpen, setPriorityOpen] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { create, update } = useTaskMutations();

  const reset = () => {
    setTitle('');
    setPriority('medium');
    setDueDate('');
    setLinkedEntity(null);
  };

  const collapse = () => {
    reset();
    setExpanded(false);
  };

  const handleCreate = useCallback(async () => {
    const trimmed = title.trim();
    if (!trimmed) return;

    try {
      const created = await create.mutateAsync({
        title: trimmed,
        priority,
        dueDate: dueDate ? new Date(dueDate).toISOString() : undefined,
        ...(linkedEntity?.type === 'donor' && { contactId: linkedEntity.id }),
        ...(linkedEntity?.type === 'campaign' && { campaignId: linkedEntity.id }),
        ...(linkedEntity?.type === 'event' && { eventId: linkedEntity.id }),
      });
      if (defaultStatus !== 'open' && created?.id) {
        await update.mutateAsync({ id: created.id, data: { status: defaultStatus } });
      }
      toast.success('Task created');
      reset();
      inputRef.current?.focus();
    } catch {
      toast.error('Failed to create task');
    }
  }, [title, priority, dueDate, defaultStatus, create, update, linkedEntity]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleCreate();
    } else if (e.key === 'Escape') {
      collapse();
    }
  };

  const priCfg = PRIORITY_CONFIG[priority];

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-[12px] text-muted-foreground hover:bg-muted/40 hover:text-foreground transition-colors"
      >
        <Plus className="h-3.5 w-3.5" />
        Add task
      </button>
    );
  }

  return (
    <div className="rounded-md border border-border/60 bg-card px-2 py-2 space-y-2">
      <Input
        ref={inputRef}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Task name"
        autoFocus
        className="h-7 border-0 bg-transparent px-0 py-0 text-[13px] font-medium shadow-none focus-visible:ring-0"
      />
      <div className="flex items-center gap-2">
        {/* Priority picker */}
        <Popover open={priorityOpen} onOpenChange={setPriorityOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className={cn(
                'shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-medium',
                priCfg.class
              )}
            >
              {priCfg.label}
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-28 p-1" align="start">
            {PRIORITY_OPTIONS.map((p) => {
              const cfg = PRIORITY_CONFIG[p];
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setPriority(p);
                    setPriorityOpen(false);
                  }}
                  className={cn(
                    'flex w-full items-center gap-1.5 rounded px-2 py-1 text-[12px] font-medium hover:bg-muted/60',
                    priority === p && 'bg-muted'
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

        {/* Date picker */}
        <Popover open={dateOpen} onOpenChange={setDateOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="shrink-0 flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-muted-foreground hover:bg-muted/60"
            >
              <CalendarIcon className="h-3 w-3" />
              {dueDate ? formatShortDate(dueDate) : 'Date'}
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={dueDate ? new Date(dueDate) : undefined}
              onSelect={(d) => {
                setDueDate(d ? d.toISOString().slice(0, 10) : '');
                setDateOpen(false);
              }}
              autoFocus
            />
            {dueDate && (
              <div className="border-t px-3 py-2">
                <button
                  type="button"
                  onClick={() => {
                    setDueDate('');
                    setDateOpen(false);
                  }}
                  className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3 w-3" />
                  Clear date
                </button>
              </div>
            )}
          </PopoverContent>
        </Popover>

        {/* Entity linker */}
        <EntityLinker value={linkedEntity} onChange={setLinkedEntity} />

        <div className="flex-1" />

        <Button variant="ghost" size="sm" className="h-6 px-2 text-[11px]" onClick={collapse}>
          Cancel
        </Button>
        <Button
          size="sm"
          className="h-6 px-2.5 text-[11px]"
          onClick={handleCreate}
          disabled={!title.trim() || create.isPending}
        >
          Add
        </Button>
      </div>
    </div>
  );
}
