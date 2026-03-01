'use client';

import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Button,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@dl/ui/components/ui';
import {
  Plus,
  CheckSquare,
  Clock,
  AlertTriangle,
  ListTodo,
  Loader2,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import { StatCard } from '@/components/ui/stat-card';
import { EmptyState } from '@/components/ui/empty-state';
import { containerVariants, itemVariants } from '@/lib/motion';
import { useTaskListQuery, useTaskMutations, type Task, type TaskStatus } from '@dl/api';
import { TaskCard } from '@/components/tasks/TaskCard';
import { CreateTaskSheet } from '@/components/tasks/CreateTaskSheet';

const PAGE_SIZE = 12;

const STATUS_TABS: { value: TaskStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'canceled', label: 'Canceled' },
];

export default function TasksPage() {
  const [tab, setTab] = useState<string>('all');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [page, setPage] = useState(1);

  const statusFilter = tab === 'all' ? undefined : (tab as TaskStatus);
  const { data: tasks = [], isLoading, isError, refetch } = useTaskListQuery({
    limit: 100,
    status: statusFilter,
  });
  const { complete } = useTaskMutations();

  const totalPages = Math.max(1, Math.ceil(tasks.length / PAGE_SIZE));
  const paginatedTasks = useMemo(
    () => tasks.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [tasks, page]
  );

  const counts = useMemo(() => {
    const c = { open: 0, in_progress: 0, completed: 0, canceled: 0, overdue: 0 };
    const now = new Date();
    for (const t of tasks) {
      if (t.status in c) c[t.status as keyof typeof c]++;
      if (
        t.dueDate &&
        new Date(t.dueDate) < now &&
        t.status !== 'completed' &&
        t.status !== 'canceled'
      ) {
        c.overdue++;
      }
    }
    return c;
  }, [tasks]);

  const handleComplete = (task: Task) => {
    complete.mutate(task.id, {
      onSuccess: () => toast.success(`"${task.title}" completed`),
      onError: (err: any) => toast.error(err?.message || 'Failed to complete task'),
    });
  };

  const handleTabChange = (value: string) => {
    setTab(value);
    setPage(1);
  };

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants} className="flex items-start justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Tasks</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {counts.open + counts.in_progress} active · {counts.overdue > 0 && `${counts.overdue} overdue · `}
            {tasks.length} total
          </p>
        </div>
        <Button size="sm" onClick={() => setSheetOpen(true)}>
          <Plus className="mr-1.5 h-3.5 w-3.5" />
          New Task
        </Button>
      </motion.div>

      <motion.div variants={itemVariants} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Open" value={counts.open} icon={ListTodo} delay={0} />
        <StatCard title="In Progress" value={counts.in_progress} icon={Loader2} delay={0.05} />
        <StatCard title="Completed" value={counts.completed} icon={CheckSquare} delay={0.1} />
        <StatCard
          title="Overdue"
          value={counts.overdue}
          icon={AlertTriangle}
          delay={0.15}
        />
      </motion.div>

      <motion.div variants={itemVariants}>
        <Tabs value={tab} onValueChange={handleTabChange}>
          <TabsList variant="underline" className="w-full justify-start">
            {STATUS_TABS.map((t) => (
              <TabsTrigger key={t.value} value={t.value} variant="underline">
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>

          {STATUS_TABS.map((t) => (
            <TabsContent key={t.value} value={t.value}>
              {isLoading ? (
                <div className="flex items-center justify-center py-16">
                  <Clock className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              ) : isError ? (
                <div className="flex flex-col items-center justify-center py-16 gap-3">
                  <AlertTriangle className="h-8 w-8 text-destructive" />
                  <p className="text-[13px] text-muted-foreground">Failed to load tasks</p>
                  <Button variant="outline" size="sm" onClick={() => refetch()}>
                    <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                    Retry
                  </Button>
                </div>
              ) : tasks.length === 0 ? (
                <EmptyState
                  icon={ListTodo}
                  title={t.value === 'all' ? 'No tasks yet' : `No ${t.label.toLowerCase()} tasks`}
                  description="Create your first task to start tracking work"
                  action={
                    <Button size="sm" onClick={() => setSheetOpen(true)}>
                      <Plus className="mr-1.5 h-3.5 w-3.5" />
                      New Task
                    </Button>
                  }
                />
              ) : (
                <>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {paginatedTasks.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        onComplete={handleComplete}
                      />
                    ))}
                  </div>

                  {totalPages > 1 && (
                    <div className="mt-4 flex items-center justify-between border-t border-border/40 pt-4">
                      <p className="text-[12px] text-muted-foreground">
                        Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, tasks.length)} of{' '}
                        {tasks.length}
                      </p>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 w-7 p-0"
                          disabled={page <= 1}
                          onClick={() => setPage((p) => p - 1)}
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                        </Button>
                        {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                          <Button
                            key={p}
                            variant={p === page ? 'default' : 'outline'}
                            size="sm"
                            className="h-7 w-7 p-0 text-[12px]"
                            onClick={() => setPage(p)}
                          >
                            {p}
                          </Button>
                        ))}
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 w-7 p-0"
                          disabled={page >= totalPages}
                          onClick={() => setPage((p) => p + 1)}
                        >
                          <ChevronRight className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </TabsContent>
          ))}
        </Tabs>
      </motion.div>

      <CreateTaskSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
      />
    </motion.div>
  );
}
