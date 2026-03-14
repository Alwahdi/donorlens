'use client';

import { DndContext, DragOverlay } from '@dnd-kit/core';
import { Clock } from 'lucide-react';
import type { Task, TaskStatus, UpdateTaskInput } from '@dl/api';
import { useKanbanDnd } from './useKanbanDnd';
import { KanbanColumn } from './KanbanColumn';
import { KanbanCard } from './KanbanCard';

const STATUSES: TaskStatus[] = ['open', 'in_progress', 'completed', 'canceled'];

interface KanbanBoardProps {
  columns: Record<TaskStatus, Task[]>;
  moveTask: (taskId: string, newStatus: TaskStatus) => void;
  isLoading: boolean;
  onEdit?: (task: Task) => void;
  onComplete?: (task: Task) => void;
  onDelete?: (task: Task) => void;
  onInlineUpdate?: (taskId: string, data: UpdateTaskInput) => Promise<void>;
}

export function KanbanBoard({
  columns,
  moveTask,
  isLoading,
  onEdit,
  onComplete,
  onDelete,
  onInlineUpdate,
}: KanbanBoardProps) {
  const { sensors, collisionDetection, activeTask, onDragStart, onDragEnd, onDragCancel } =
    useKanbanDnd({ columns, moveTask });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Clock className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={onDragCancel}
    >
      <div
        className="flex gap-3 overflow-x-auto pb-2 min-h-0"
        style={{ height: 'calc(100vh - 320px)' }}
      >
        {STATUSES.map((status) => (
          <KanbanColumn
            key={status}
            status={status}
            tasks={columns[status]}
            onEdit={onEdit}
            onComplete={onComplete}
            onDelete={onDelete}
            onInlineUpdate={onInlineUpdate}
          />
        ))}
      </div>

      <DragOverlay dropAnimation={null}>
        {activeTask && <KanbanCard task={activeTask} isOverlay />}
      </DragOverlay>
    </DndContext>
  );
}
