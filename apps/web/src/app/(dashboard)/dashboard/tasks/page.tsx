'use client';

import { useState, useMemo, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Tabs, TabsList, TabsTrigger } from '@dl/ui/components/ui';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@dl/ui/components/ui/alert-dialog';
import { LayoutGrid, List, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { StatCard } from '@/components/ui/stat-card';
import { containerVariants, itemVariants } from '@/lib/motion';
import { useTaskMutations, type Task, type TaskStatus } from '@dl/api';
import { CreateTaskSheet } from '@/components/tasks/CreateTaskSheet';
import { KanbanBoard } from '@/components/tasks/kanban/KanbanBoard';
import { KanbanFilters } from '@/components/tasks/kanban/KanbanFilters';
import { useKanbanState } from '@/components/tasks/kanban/useKanbanState';
import { InlineTaskRow } from '@/components/tasks/InlineTaskRow';
import { InlineAddTask } from '@/components/tasks/InlineAddTask';
import { TaskSection } from '@/components/tasks/TaskSection';
import { useInlineTaskUpdate } from '@/components/tasks/useInlineTaskUpdate';

const STATUS_SECTIONS: { status: TaskStatus; label: string; defaultCollapsed: boolean }[] = [
  { status: 'open', label: 'Open', defaultCollapsed: false },
  { status: 'in_progress', label: 'In Progress', defaultCollapsed: false },
  { status: 'completed', label: 'Completed', defaultCollapsed: true },
  { status: 'canceled', label: 'Canceled', defaultCollapsed: true },
];

function getStoredView(): string {
  if (typeof window === 'undefined') return 'board';
  return localStorage.getItem('dl:tasks:view') || 'board';
}

export default function TasksPage() {
  const [view, setView] = useState(getStoredView);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editTask, setEditTask] = useState<Task | undefined>();
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);

  const {
    columns,
    counts,
    assignees,
    moveTask,
    filters,
    setFilters,
    resetFilters,
    hasActiveFilters,
    isLoading,
    allTasks,
  } = useKanbanState();

  const { complete, remove } = useTaskMutations();
  const { inlineUpdate } = useInlineTaskUpdate();

  const handleViewChange = (v: string) => {
    setView(v);
    localStorage.setItem('dl:tasks:view', v);
  };

  const handleComplete = useCallback(
    (task: Task) => {
      complete.mutate(task.id, {
        onSuccess: () => toast.success(`"${task.title}" completed`),
        onError: (err: any) => toast.error(err?.message || 'Failed to complete task'),
      });
    },
    [complete]
  );

  const handleEdit = useCallback((task: Task) => {
    setEditTask(task);
    setSheetOpen(true);
  }, []);

  const handleDelete = useCallback((task: Task) => {
    setDeleteTarget(task);
  }, []);

  const confirmDelete = useCallback(() => {
    if (!deleteTarget) return;
    remove.mutate(deleteTarget.id, {
      onSuccess: () => {
        toast.success(`"${deleteTarget.title}" deleted`);
        setDeleteTarget(null);
      },
      onError: (err: any) => toast.error(err?.message || 'Failed to delete task'),
    });
  }, [deleteTarget, remove]);

  const handleSheetClose = useCallback(() => {
    setSheetOpen(false);
    setEditTask(undefined);
  }, []);

  // Group filtered tasks by status for list view
  const groupedTasks = useMemo(() => {
    let result = allTasks;
    if (filters.search) {
      const q = filters.search.toLowerCase();
      result = result.filter((t) => t.title.toLowerCase().includes(q));
    }
    if (filters.priority !== 'all') {
      result = result.filter((t) => t.priority === filters.priority);
    }
    const grouped: Record<TaskStatus, Task[]> = {
      open: [],
      in_progress: [],
      completed: [],
      canceled: [],
    };
    for (const t of result) {
      if (t.status in grouped) grouped[t.status].push(t);
    }
    return grouped;
  }, [allTasks, filters.search, filters.priority]);

  return (
    <motion.div
      className="flex flex-col gap-5 min-h-0"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants} className="flex items-start justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Tasks</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {counts.open + counts.in_progress} active ·{' '}
            {counts.overdue > 0 && `${counts.overdue} overdue · `}
            {allTasks.length} total
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Tabs value={view} onValueChange={handleViewChange}>
            <TabsList className="h-8">
              <TabsTrigger value="board" className="h-7 px-2.5 text-[12px]">
                <LayoutGrid className="mr-1 h-3.5 w-3.5" />
                Board
              </TabsTrigger>
              <TabsTrigger value="list" className="h-7 px-2.5 text-[12px]">
                <List className="mr-1 h-3.5 w-3.5" />
                List
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </motion.div>

      <motion.div variants={itemVariants} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Open" value={counts.open} accent="blue" delay={0} />
        <StatCard title="In Progress" value={counts.in_progress} accent="amber" delay={0.05} />
        <StatCard title="Completed" value={counts.completed} accent="emerald" delay={0.1} />
        <StatCard title="Overdue" value={counts.overdue} accent="red" delay={0.15} />
      </motion.div>

      <motion.div variants={itemVariants}>
        <KanbanFilters
          filters={filters}
          onFiltersChange={setFilters}
          onReset={resetFilters}
          hasActiveFilters={hasActiveFilters}
          assignees={assignees}
        />
      </motion.div>

      <motion.div variants={itemVariants} className="flex-1 min-h-0">
        {view === 'board' ? (
          <KanbanBoard
            columns={columns}
            moveTask={moveTask}
            isLoading={isLoading}
            onEdit={handleEdit}
            onComplete={handleComplete}
            onDelete={handleDelete}
            onInlineUpdate={inlineUpdate}
          />
        ) : isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Clock className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-3">
            {STATUS_SECTIONS.map(({ status, label, defaultCollapsed }) => (
              <TaskSection
                key={status}
                label={label}
                count={groupedTasks[status].length}
                defaultCollapsed={defaultCollapsed}
              >
                {groupedTasks[status].map((task) => (
                  <InlineTaskRow
                    key={task.id}
                    task={task}
                    onInlineUpdate={inlineUpdate}
                    onComplete={handleComplete}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                  />
                ))}
                {(status === 'open' || status === 'in_progress') && (
                  <InlineAddTask defaultStatus={status} />
                )}
              </TaskSection>
            ))}
          </div>
        )}
      </motion.div>

      <CreateTaskSheet open={sheetOpen} onClose={handleSheetClose} task={editTask} />

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete task?</AlertDialogTitle>
            <AlertDialogDescription>
              "{deleteTarget?.title}" will be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  );
}
