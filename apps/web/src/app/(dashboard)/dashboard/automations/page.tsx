'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Button, Badge } from '@dl/ui/components/ui';
import {
  Plus,
  Zap,
  Clock,
  Play,
  Pause,
  BarChart3,
  ListChecks,
  Mail,
  ChevronRight,
  ChevronLeft,
  RefreshCw,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@dl/ui/lib/utils';
import { containerVariants, itemVariants } from '@/lib/motion';
import { EmptyState } from '@/components/ui/empty-state';
import { WorkflowTemplateCard } from '@/components/workflows/WorkflowTemplateCard';
import {
  useWorkflowListQuery,
  useWorkflowTemplatesQuery,
  useWorkflowMutations,
  usePendingRunsQuery,
  type Workflow,
  type WorkflowTemplate,
  type WorkflowStatus,
  type TriggerType,
  type WorkflowRun,
} from '@dl/api';
import { Copy } from 'lucide-react';

const PAGE_SIZE = 10;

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

export default function AutomationsPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const {
    data: workflows = [],
    isLoading,
    isError,
    refetch,
  } = useWorkflowListQuery({ limit: 100 });
  const { data: templates = [] } = useWorkflowTemplatesQuery();
  const { data: pendingRuns = [] } = usePendingRunsQuery();
  const { create, activate, pause, duplicate, approveRun, rejectRun } = useWorkflowMutations();

  const activeCount = workflows.filter((w) => w.status === 'active').length;

  const totalPages = Math.max(1, Math.ceil(workflows.length / PAGE_SIZE));
  const paginatedWorkflows = useMemo(
    () => workflows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [workflows, page]
  );

  const handleUseTemplate = (template: WorkflowTemplate) => {
    create.mutate(
      {
        name: template.name,
        description: template.description,
        trigger_type: template.triggerType,
        trigger_config: template.triggerConfig,
        steps: template.steps,
        template_id: template.id,
      },
      {
        onSuccess: (workflow) => {
          toast.success('Workflow created from template');
          router.push(`/dashboard/automations/${workflow.id}`);
        },
        onError: (err: any) => toast.error(err?.message || 'Failed to create workflow'),
      }
    );
  };

  const handleActivate = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    activate.mutate(id, {
      onSuccess: () => toast.success('Workflow activated'),
      onError: (err: any) => toast.error(err?.message || 'Failed to activate'),
    });
  };

  const handlePause = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    pause.mutate(id, {
      onSuccess: () => toast.success('Workflow paused'),
      onError: (err: any) => toast.error(err?.message || 'Failed to pause'),
    });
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
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Automations</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {activeCount} active · {workflows.length} total
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            create.mutate(
              { name: 'Untitled Workflow', trigger_type: 'manual' },
              {
                onSuccess: (wf) => router.push(`/dashboard/automations/${wf.id}`),
                onError: (err: any) => toast.error(err?.message || 'Failed to create'),
              }
            );
          }}
        >
          <Plus className="mr-1.5 h-3.5 w-3.5" />
          New Automation
        </Button>
      </motion.div>

      {pendingRuns.length > 0 && (
        <motion.div
          variants={itemVariants}
          className="rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30 p-4"
        >
          <h2 className="mb-3 text-[13px] font-semibold text-amber-800 dark:text-amber-300">
            Pending Approval ({pendingRuns.length})
          </h2>
          <div className="flex flex-col gap-2">
            {pendingRuns.map((run) => (
              <div
                key={run.id}
                className="flex items-center justify-between rounded-md bg-white dark:bg-card p-3 shadow-sm"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Clock className="h-4 w-4 text-amber-500 shrink-0" />
                  <span className="text-[13px] font-medium text-foreground truncate">
                    {(run as any).workflowName ?? (run as any).workflow_name ?? 'Workflow'}
                  </span>
                  {run.contactIds && run.contactIds.length > 0 && (
                    <span className="text-[11px] text-muted-foreground flex items-center gap-0.5">
                      <Users className="h-3 w-3" />
                      {run.contactIds.length} contacts
                    </span>
                  )}
                </div>
                <div className="flex gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-[12px]"
                    onClick={() =>
                      rejectRun.mutate(run.id, {
                        onSuccess: () => toast.success('Run rejected'),
                        onError: (err: any) => toast.error(err?.message || 'Failed to reject'),
                      })
                    }
                    disabled={rejectRun.isPending}
                  >
                    <XCircle className="mr-1 h-3 w-3" />
                    Reject
                  </Button>
                  <Button
                    size="sm"
                    className="h-7 text-[12px]"
                    onClick={() =>
                      approveRun.mutate(run.id, {
                        onSuccess: () => toast.success('Run approved and started'),
                        onError: (err: any) => toast.error(err?.message || 'Failed to approve'),
                      })
                    }
                    disabled={approveRun.isPending}
                  >
                    <CheckCircle className="mr-1 h-3 w-3" />
                    Approve
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {templates.length > 0 && (
        <motion.div variants={itemVariants}>
          <div className="mb-3">
            <h2 className="text-[14px] font-semibold text-foreground">Quick Start Templates</h2>
            <p className="text-[12px] text-muted-foreground">
              Pre-built workflows to get started quickly
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {templates.map((t) => (
              <WorkflowTemplateCard key={t.id} template={t} onUseTemplate={handleUseTemplate} />
            ))}
          </div>
        </motion.div>
      )}

      <motion.div variants={itemVariants}>
        <h2 className="text-[14px] font-semibold text-foreground mb-3">Your Workflows</h2>

        {isError ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <AlertTriangle className="h-8 w-8 text-destructive" />
            <p className="text-[13px] text-muted-foreground">Failed to load workflows</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        ) : workflows.length === 0 && !isLoading ? (
          <EmptyState
            icon={Zap}
            title="No automations yet"
            description="Create your first workflow or start from a template above"
            action={
              <Button
                size="sm"
                onClick={() =>
                  create.mutate(
                    { name: 'Untitled Workflow', trigger_type: 'manual' },
                    {
                      onSuccess: (wf) => router.push(`/dashboard/automations/${wf.id}`),
                    }
                  )
                }
              >
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                New Automation
              </Button>
            }
          />
        ) : (
          <>
            <div className="space-y-2">
              {paginatedWorkflows.map((w) => {
                const statusCfg = STATUS_CONFIG[w.status] ?? STATUS_CONFIG.draft;
                const TriggerIcon = TRIGGER_ICONS[w.triggerType] ?? Zap;

                return (
                  <div
                    key={w.id}
                    className="flex items-center gap-3 rounded-lg border border-border/60 bg-card px-4 py-3 cursor-pointer transition-all hover:border-border hover:shadow-sm"
                    onClick={() => router.push(`/dashboard/automations/${w.id}`)}
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/10">
                      <TriggerIcon className="h-4 w-4 text-primary" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold text-foreground truncate">{w.name}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {TRIGGER_LABELS[w.triggerType]} · {w.steps.length} steps · {w.runCount} runs
                      </p>
                    </div>

                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium shrink-0',
                        statusCfg.badge
                      )}
                    >
                      <span className={cn('h-1.5 w-1.5 rounded-full', statusCfg.dot)} />
                      {statusCfg.label}
                    </span>

                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0 shrink-0"
                      onClick={(e) => {
                        e.stopPropagation();
                        duplicate.mutate(w.id, {
                          onSuccess: (dup) => {
                            toast.success('Workflow duplicated');
                            router.push(`/dashboard/automations/${dup.id}`);
                          },
                          onError: (err: any) => toast.error(err?.message || 'Failed to duplicate'),
                        });
                      }}
                      title="Duplicate"
                    >
                      <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                    </Button>

                    {w.status === 'draft' || w.status === 'paused' ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 shrink-0"
                        onClick={(e) => handleActivate(w.id, e)}
                        title="Activate"
                      >
                        <Play className="h-3.5 w-3.5 text-emerald-500" />
                      </Button>
                    ) : w.status === 'active' ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 shrink-0"
                        onClick={(e) => handlePause(w.id, e)}
                        title="Pause"
                      >
                        <Pause className="h-3.5 w-3.5 text-amber-500" />
                      </Button>
                    ) : null}

                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  </div>
                );
              })}
            </div>

            {totalPages > 1 && (
              <div className="mt-4 flex items-center justify-between border-t border-border/40 pt-4">
                <p className="text-[12px] text-muted-foreground">
                  Showing {(page - 1) * PAGE_SIZE + 1}–
                  {Math.min(page * PAGE_SIZE, workflows.length)} of {workflows.length}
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
      </motion.div>
    </motion.div>
  );
}
