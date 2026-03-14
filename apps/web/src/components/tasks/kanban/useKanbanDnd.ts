'use client';

import { useState, useCallback, useMemo } from 'react';
import {
  useSensor,
  useSensors,
  PointerSensor,
  KeyboardSensor,
  closestCorners,
  type DragStartEvent,
  type DragEndEvent,
  type DragOverEvent,
  type CollisionDetection,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import type { Task, TaskStatus } from '@dl/api';

const COLUMN_STATUSES: TaskStatus[] = ['open', 'in_progress', 'completed', 'canceled'];

interface UseKanbanDndOptions {
  columns: Record<TaskStatus, Task[]>;
  moveTask: (taskId: string, newStatus: TaskStatus) => void;
}

export function useKanbanDnd({ columns, moveTask }: UseKanbanDndOptions) {
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const collisionDetection: CollisionDetection = useMemo(() => closestCorners, []);

  const activeTask = useMemo(() => {
    if (!activeId) return null;
    for (const status of COLUMN_STATUSES) {
      const found = columns[status].find((t) => t.id === activeId);
      if (found) return found;
    }
    return null;
  }, [activeId, columns]);

  const resolveStatus = useCallback(
    (overId: string | number): TaskStatus | null => {
      const id = String(overId);
      if (id.startsWith('column-')) {
        return id.replace('column-', '') as TaskStatus;
      }
      for (const status of COLUMN_STATUSES) {
        if (columns[status].some((t) => t.id === id)) return status;
      }
      return null;
    },
    [columns]
  );

  const onDragStart = useCallback((event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  }, []);

  const onDragEnd = useCallback(
    (event: DragEndEvent) => {
      setActiveId(null);
      const { active, over } = event;
      if (!over) return;

      const targetStatus = resolveStatus(over.id);
      if (!targetStatus) return;

      moveTask(active.id as string, targetStatus);
    },
    [resolveStatus, moveTask]
  );

  const onDragCancel = useCallback(() => {
    setActiveId(null);
  }, []);

  return {
    sensors,
    collisionDetection,
    activeId,
    activeTask,
    onDragStart,
    onDragEnd,
    onDragCancel,
  };
}
