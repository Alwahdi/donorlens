'use client';

import { useState } from 'react';
import { use } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Button, Badge } from '@dl/ui/components/ui';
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
import {
  ArrowLeft,
  Play,
  Pause,
  Trash2,
  Zap,
  Clock,
  ListChecks,
  Mail,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  Copy,
  Ban,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@dl/ui/lib/utils';
import { AgentDots } from '@/components/ui/agent-loader';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatDate } from '@/lib/format';
import { WorkflowStepEditor } from '@/components/workflows/WorkflowStepEditor';
import {
  useWorkflowQuery,
  useWorkflowRunsQuery,
  useWorkflowMutations,
  type WorkflowStatus,
  type TriggerType,
  type WorkflowStep,
} from '@dl/api';

const STATUS_CONFIG: Record<WorkflowStatus, { label: string; dot: string; badge: string }> = {
  draft: {
    label: 'Draft',
    dot: 'bg-slate-400',
    badge: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
  },
  active: {
    label: 'Active',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  paused: {
    label: 'Paused',
    dot: 'bg-amber-500',
    badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  },
  archived: {
    label: 'Archived',
    dot: 'bg-red-400',
    badge: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20',
  },
};

const TRIGGER_ICONS: Record<TriggerType, React.ElementType> = {
  event: Zap,
  schedule: Clock,
  segment_enter: ListChecks,
  manual: Mail,
};

const TRIGGER_LABELS: Record<TriggerType, string> = {
  event: 'Event-based',
  schedule: 'Scheduled',
  segment_enter: 'Segment Entry',
  manual: 'Manual',
};

const RUN_STATUS_CONFIG: Record<string, { label: string; icon: React.ElementType; cls: string }> = {
  pending_approval: { label: 'Pending', icon: Clock, cls: 'text-amber-500' },
  approved: { label: 'Approved', icon: CheckCircle2, cls: 'text-blue-400' },
  running: { label: 'Running', icon: Loader2, cls: 'text-blue-500' },
  completed: { label: 'Completed', icon: CheckCircle2, cls: 'text-emerald-500' },
  failed: { label: 'Failed', icon: XCircle, cls: 'text-red-500' },
  canceled: { label: 'Canceled', icon: Ban, cls: 'text-slate-400' },
  rejected: { label: 'Rejected', icon: XCircle, cls: 'text-red-400' },
};

export default function WorkflowDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [tab, setTab] = useState<'steps' | 'runs'>('steps');
  const [deleteOpen, setDeleteOpen] = useState(false);

  const { data: workflow, isLoading } = useWorkflowQuery(id);
  const { data: runs = [] } = useWorkflowRunsQuery(id);
  const { update, remove, activate, pause, duplicate, cancelRun } = useWorkflowMutations();

  if (isLoading || !workflow) {
    return (
      <div className="flex items-center justify-center py-20">
        <AgentDots size="lg" className="text-muted-foreground" />
      </div>
    );
  }

  const statusCfg = STATUS_CONFIG[workflow.status] ?? STATUS_CONFIG.draft;
  const TriggerIcon = TRIGGER_ICONS[workflow.triggerType] ?? Zap;

  const handleActivate = () => {
    activate.mutate(id, {
      onSuccess: () => toast.success('Workflow activated'),
      onError: (err: any) => toast.error(err?.message || 'Failed to activate'),
    });
  };

  const handlePause = () => {
    pause.mutate(id, {
      onSuccess: () => toast.success('Workflow paused'),
      onError: (err: any) => toast.error(err?.message || 'Failed to pause'),
    });
  };

  const handleDeleteConfirm = () => {
    remove.mutate(id, {
      onSuccess: () => {
        toast.success('Workflow deleted');
        router.push('/dashboard/automations');
      },
      onError: (err: any) => toast.error(err?.message || 'Failed to delete'),
    });
    setDeleteOpen(false);
  };

  const handleStepsChange = (steps: WorkflowStep[]) => {
    update.mutate(
      { id, data: { steps } },
      { onError: (err: any) => toast.error(err?.message || 'Failed to save steps') }
    );
  };

  const isEditable = workflow.status === 'draft' || workflow.status === 'paused';

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Header */}
      <motion.div variants={itemVariants}>
        <button
          className="mb-3 flex items-center gap-1 text-[12px] font-medium text-muted-foreground hover:text-foreground transition-colors"
          onClick={() => router.push('/dashboard/automations')}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Automations
        </button>

        <div className="flex items-start justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <TriggerIcon className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
                {workflow.name}
              </h1>
              <div className="mt-1 flex items-center gap-2">
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium',
                    statusCfg.badge
                  )}
                >
                  <span className={cn('h-1.5 w-1.5 rounded-full', statusCfg.dot)} />
                  {statusCfg.label}
                </span>
                <span className="text-[12px] text-muted-foreground">
                  {TRIGGER_LABELS[workflow.triggerType]} · {workflow.steps.length} steps ·{' '}
                  {workflow.runCount} runs
                </span>
              </div>
              {workflow.description && (
                <p className="mt-1.5 text-[13px] text-muted-foreground max-w-xl">
                  {workflow.description}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {(workflow.status === 'draft' || workflow.status === 'paused') && (
              <Button size="sm" onClick={handleActivate}>
                <Play className="mr-1.5 h-3.5 w-3.5" />
                Activate
              </Button>
            )}
            {workflow.status === 'active' && (
              <Button size="sm" variant="outline" onClick={handlePause}>
                <Pause className="mr-1.5 h-3.5 w-3.5" />
                Pause
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                duplicate.mutate(id, {
                  onSuccess: (dup) => {
                    toast.success('Workflow duplicated');
                    router.push(`/dashboard/automations/${dup.id}`);
                  },
                  onError: (err: any) => toast.error(err?.message || 'Failed to duplicate'),
                })
              }
            >
              <Copy className="mr-1.5 h-3.5 w-3.5" />
              Duplicate
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="text-destructive"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
              Delete
            </Button>
          </div>
        </div>
      </motion.div>

      {/* Info cards */}
      <motion.div variants={itemVariants} className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-border/60 bg-card px-4 py-3">
          <p className="text-[11px] font-medium text-muted-foreground mb-1">Trigger</p>
          <div className="flex items-center gap-2">
            <TriggerIcon className="h-4 w-4 text-primary" />
            <span className="text-[14px] font-semibold text-foreground">
              {TRIGGER_LABELS[workflow.triggerType]}
            </span>
          </div>
        </div>
        <div className="rounded-lg border border-border/60 bg-card px-4 py-3">
          <p className="text-[11px] font-medium text-muted-foreground mb-1">Total Runs</p>
          <p className="text-[22px] font-bold tabular-nums text-foreground">{workflow.runCount}</p>
        </div>
        <div className="rounded-lg border border-border/60 bg-card px-4 py-3">
          <p className="text-[11px] font-medium text-muted-foreground mb-1">Last Run</p>
          <p className="text-[14px] font-semibold text-foreground">
            {workflow.lastRunAt ? formatDate(workflow.lastRunAt) : 'Never'}
          </p>
        </div>
      </motion.div>

      {/* Execution Limits */}
      {(workflow.maxRunsPerDay || workflow.maxConcurrentRuns || workflow.stepTimeoutSeconds) && (
        <motion.div variants={itemVariants} className="grid gap-3 sm:grid-cols-3">
          {workflow.maxRunsPerDay && (
            <div className="rounded-lg border border-border/60 bg-card px-4 py-3">
              <p className="text-[11px] font-medium text-muted-foreground mb-1">Daily Limit</p>
              <p className="text-[14px] font-semibold text-foreground tabular-nums">
                {workflow.maxRunsPerDay} runs/day
              </p>
            </div>
          )}
          {workflow.maxConcurrentRuns && (
            <div className="rounded-lg border border-border/60 bg-card px-4 py-3">
              <p className="text-[11px] font-medium text-muted-foreground mb-1">Concurrent Limit</p>
              <p className="text-[14px] font-semibold text-foreground tabular-nums">
                {workflow.maxConcurrentRuns} concurrent
              </p>
            </div>
          )}
          {workflow.stepTimeoutSeconds && (
            <div className="rounded-lg border border-border/60 bg-card px-4 py-3">
              <p className="text-[11px] font-medium text-muted-foreground mb-1">Step Timeout</p>
              <p className="text-[14px] font-semibold text-foreground tabular-nums">
                {workflow.stepTimeoutSeconds}s
              </p>
            </div>
          )}
        </motion.div>
      )}

      {/* Tabs */}
      <motion.div variants={itemVariants}>
        <div className="flex gap-1 border-b border-border mb-4">
          <button
            className={cn(
              'px-3 py-2 text-[13px] font-medium transition-colors border-b-2',
              tab === 'steps'
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
            onClick={() => setTab('steps')}
          >
            Steps ({workflow.steps.length})
          </button>
          <button
            className={cn(
              'px-3 py-2 text-[13px] font-medium transition-colors border-b-2',
              tab === 'runs'
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
            onClick={() => setTab('runs')}
          >
            Run History ({runs.length})
          </button>
        </div>

        {tab === 'steps' && (
          <div className="max-w-2xl mx-auto">
            <WorkflowStepEditor
              steps={workflow.steps}
              onChange={handleStepsChange}
              readOnly={!isEditable}
            />
            {!isEditable && (
              <p className="mt-3 text-center text-[11px] text-muted-foreground">
                Pause the workflow to edit steps
              </p>
            )}
          </div>
        )}

        {tab === 'runs' && (
          <div className="space-y-2">
            {runs.length === 0 ? (
              <p className="text-center text-[13px] text-muted-foreground py-8">
                No runs yet. Activate the workflow and trigger it to see run history.
              </p>
            ) : (
              <div className="rounded-lg border border-border/60 overflow-hidden">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border/60 bg-muted/30">
                      <th className="px-4 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Status
                      </th>
                      <th className="px-4 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Started
                      </th>
                      <th className="px-4 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Step
                      </th>
                      <th className="px-4 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Completed
                      </th>
                      <th className="px-4 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Error
                      </th>
                      <th className="px-4 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {runs.map((run) => {
                      const runCfg = RUN_STATUS_CONFIG[run.status] ?? RUN_STATUS_CONFIG.running;
                      const RunIcon = runCfg.icon;
                      return (
                        <tr key={run.id} className="border-b border-border/30 last:border-0">
                          <td className="px-4 py-2.5">
                            <span
                              className={cn(
                                'flex items-center gap-1.5 text-[12px] font-medium',
                                runCfg.cls
                              )}
                            >
                              <RunIcon
                                className={cn(
                                  'h-3.5 w-3.5',
                                  run.status === 'running' && 'animate-spin'
                                )}
                              />
                              {runCfg.label}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-[12px] text-muted-foreground tabular-nums">
                            {formatDate(run.startedAt)}
                          </td>
                          <td className="px-4 py-2.5 text-[12px] text-foreground tabular-nums">
                            {run.currentStep + 1} / {workflow.steps.length}
                          </td>
                          <td className="px-4 py-2.5 text-[12px] text-muted-foreground tabular-nums">
                            {run.completedAt ? formatDate(run.completedAt) : '--'}
                          </td>
                          <td className="px-4 py-2.5 text-[12px] text-red-500 max-w-[200px] truncate">
                            {run.errorMessage || '--'}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            {['running', 'pending_approval', 'approved'].includes(run.status) && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 text-[11px] text-muted-foreground hover:text-destructive"
                                onClick={() =>
                                  cancelRun.mutate(run.id, {
                                    onSuccess: () => toast.success('Run canceled'),
                                    onError: (err: any) =>
                                      toast.error(err?.message || 'Failed to cancel'),
                                  })
                                }
                                disabled={cancelRun.isPending}
                              >
                                <Ban className="mr-1 h-3 w-3" />
                                Cancel
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </motion.div>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this workflow?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete &ldquo;{workflow.name}&rdquo;. This action cannot be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDeleteConfirm}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  );
}
