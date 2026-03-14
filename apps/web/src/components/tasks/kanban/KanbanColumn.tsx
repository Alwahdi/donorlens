'use client';

import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { ScrollArea } from '@dl/ui/components/ui/scroll-area';
import { cn } from '@dl/ui/lib/utils';
import type { Task, TaskStatus, UpdateTaskInput } from '@dl/api';
import { KanbanCard } from './KanbanCard';
import { InlineAddTask } from '../InlineAddTask';

const COLUMN_CONFIG: Record<TaskStatus, { label: string; accent: string; emptyText: string }> = {
  open: { label: 'Open', accent: 'border-t-blue-500', emptyText: 'No open tasks' },
  in_progress: {
    label: 'In Progress',
    accent: 'border-t-amber-500',
    emptyText: 'Nothing in progress',
  },
  completed: {
    label: 'Completed',
    accent: 'border-t-emerald-500',
    emptyText: 'No completed tasks',
  },
  canceled: {
    label: 'Canceled',
    accent: 'border-t-muted-foreground/40',
    emptyText: 'No canceled tasks',
  },
};

interface KanbanColumnProps {
  status: TaskStatus;
  tasks: Task[];
  onEdit?: (task: Task) => void;
  onComplete?: (task: Task) => void;
  onDelete?: (task: Task) => void;
  onInlineUpdate?: (taskId: string, data: UpdateTaskInput) => Promise<void>;
}

export function KanbanColumn({
  status,
  tasks,
  onEdit,
  onComplete,
  onDelete,
  onInlineUpdate,
}: KanbanColumnProps) {
  const config = COLUMN_CONFIG[status];
  const { setNodeRef, isOver } = useDroppable({ id: `column-${status}` });

  return (
    <div
      className={cn(
        'flex flex-col rounded-lg border border-border/60 bg-muted/20 min-w-[272px] flex-1 min-h-0 border-t-4',
        config.accent,
        isOver && 'ring-2 ring-primary/20'
      )}
    >
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-border/40">
        <h3 className="text-[13px] font-semibold text-foreground">{config.label}</h3>
        <span className="text-[11px] text-muted-foreground font-medium tabular-nums">
          {tasks.length}
        </span>
      </div>

      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className="flex-1 min-h-0">
          <ScrollArea className="h-full">
            <div className="flex flex-col gap-2 p-2 min-h-[120px]">
              {tasks.length === 0 ? (
                <div className="flex items-center justify-center py-8">
                  <p className="text-[12px] text-muted-foreground/60">{config.emptyText}</p>
                </div>
              ) : (
                tasks.map((task) => (
                  <KanbanCard
                    key={task.id}
                    task={task}
                    onEdit={onEdit}
                    onComplete={onComplete}
                    onDelete={onDelete}
                    onInlineUpdate={onInlineUpdate}
                  />
                ))
              )}
              {(status === 'open' || status === 'in_progress') && (
                <InlineAddTask defaultStatus={status} />
              )}
            </div>
          </ScrollArea>
        </div>
      </SortableContext>
    </div>
  );
}
