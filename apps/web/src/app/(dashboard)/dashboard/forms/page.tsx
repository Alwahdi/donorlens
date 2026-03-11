'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Button, type ColumnDef } from '@dl/ui/components/ui';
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@dl/ui/components/ui/dropdown-menu';
import {
  Plus,
  FileText,
  Eye,
  MousePointerClick,
  TrendingUp,
  MoreHorizontal,
  Pencil,
  Copy,
  Trash2,
  Globe,
  Archive,
} from 'lucide-react';
import { StatCard } from '@/components/ui/stat-card';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@dl/ui/lib/utils';
import { formatDate } from '@/lib/format';
import { containerVariants, itemVariants } from '@/lib/motion';
import { useFormListQuery, useFormMutations } from '@dl/api';
import type { Form } from '@dl/api';

type FormStatus = 'draft' | 'active' | 'archived';

const STATUS_CONFIG: Record<FormStatus, { label: string; dot: string; badge: string }> = {
  draft: {
    label: 'Draft',
    dot: 'bg-slate-400',
    badge: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
  },
  active: {
    label: 'Published',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  archived: {
    label: 'Archived',
    dot: 'bg-amber-500',
    badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  },
};

export default function FormsPage() {
  const router = useRouter();
  const { data: forms = [], isLoading } = useFormListQuery({});
  const { create, clone, remove } = useFormMutations();
  const [deleteTarget, setDeleteTarget] = useState<Form | null>(null);

  const stats = useMemo(() => {
    const published = forms.filter((f) => f.status === 'active');
    const totalViews = forms.reduce((s, f) => s + (f.viewCount ?? 0), 0);
    const totalSubmissions = forms.reduce((s, f) => s + (f.submissionCount ?? 0), 0);
    const avgConversion = totalViews > 0 ? (totalSubmissions / totalViews) * 100 : 0;
    return {
      total: forms.length,
      published: published.length,
      totalViews,
      totalSubmissions,
      avgConversion,
    };
  }, [forms]);

  const handleCreate = async () => {
    try {
      const result = await create.mutateAsync({
        name: 'Untitled Form',
        type: 'contact',
        fields: [],
      });
      router.push(`/dashboard/forms/${result.id}`);
    } catch {
      // handled by hook
    }
  };

  const handleClone = async (form: Form) => {
    try {
      await clone.mutateAsync(form.id);
    } catch {
      // handled by hook
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await remove.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
    } catch {
      // handled by hook
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (forms.length === 0) {
    return (
      <motion.div
        className="space-y-5"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        <motion.div variants={itemVariants} className="flex items-start justify-between">
          <div>
            <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Forms</h1>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              Create donation and registration forms
            </p>
          </div>
        </motion.div>
        <motion.div variants={itemVariants}>
          <EmptyState
            icon={FileText}
            title="No forms yet"
            description="Create your first form to start collecting donations and registrations"
            action={
              <Button size="sm" onClick={handleCreate} disabled={create.isPending}>
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Create Form
              </Button>
            }
          />
        </motion.div>
      </motion.div>
    );
  }

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Page header */}
      <motion.div variants={itemVariants} className="flex items-start justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Forms</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {stats.total} form{stats.total !== 1 ? 's' : ''} ·{' '}
            {stats.totalSubmissions.toLocaleString()} submissions
          </p>
        </div>
        <Button size="sm" onClick={handleCreate} disabled={create.isPending}>
          <Plus className="mr-1.5 h-3.5 w-3.5" />
          Create Form
        </Button>
      </motion.div>

      {/* Stats */}
      <motion.div variants={itemVariants} className="grid gap-3 sm:grid-cols-4">
        <StatCard title="Total Forms" value={stats.total} accent="blue" delay={0} />
        <StatCard title="Published" value={stats.published} accent="emerald" delay={0.05} />
        <StatCard
          title="Total Views"
          value={stats.totalViews.toLocaleString()}
          accent="violet"
          delay={0.1}
        />
        <StatCard
          title="Avg Conversion"
          value={`${stats.avgConversion.toFixed(1)}%`}
          accent="cyan"
          delay={0.15}
        />
      </motion.div>

      {/* Form cards grid */}
      <motion.div variants={itemVariants} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {forms.map((form) => {
          const statusCfg = STATUS_CONFIG[form.status as FormStatus] ?? STATUS_CONFIG.draft;
          const views = form.viewCount ?? 0;
          const submissions = form.submissionCount ?? 0;
          const conversion = views > 0 ? ((submissions / views) * 100).toFixed(1) : '0.0';

          return (
            <div
              key={form.id}
              className="group relative rounded-lg border border-border/70 bg-card p-5 transition-colors hover:border-border cursor-pointer"
              onClick={() => router.push(`/dashboard/forms/${form.id}`)}
            >
              {/* Header */}
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1 min-w-0">
                  <h3 className="text-[14px] font-semibold text-foreground truncate">
                    {form.name}
                  </h3>
                  {form.description && (
                    <p className="mt-0.5 text-[12px] text-muted-foreground line-clamp-1">
                      {form.description}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0 ml-3">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium',
                      statusCfg.badge
                    )}
                  >
                    <span className={cn('h-1.5 w-1.5 rounded-full', statusCfg.dot)} />
                    {statusCfg.label}
                  </span>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-44">
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          router.push(`/dashboard/forms/${form.id}`);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5 mr-2" />
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          handleClone(form);
                        }}
                      >
                        <Copy className="h-3.5 w-3.5 mr-2" />
                        Clone
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-destructive focus:text-destructive"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTarget(form);
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5 mr-2" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>

              {/* Metrics */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <div className="flex items-center gap-1 mb-0.5">
                    <Eye className="h-3 w-3 text-muted-foreground" />
                    <span className="text-[11px] text-muted-foreground">Views</span>
                  </div>
                  <p className="text-[16px] font-semibold tabular-nums text-foreground">
                    {views.toLocaleString()}
                  </p>
                </div>
                <div>
                  <div className="flex items-center gap-1 mb-0.5">
                    <MousePointerClick className="h-3 w-3 text-muted-foreground" />
                    <span className="text-[11px] text-muted-foreground">Submissions</span>
                  </div>
                  <p className="text-[16px] font-semibold tabular-nums text-foreground">
                    {submissions.toLocaleString()}
                  </p>
                </div>
                <div>
                  <div className="flex items-center gap-1 mb-0.5">
                    <TrendingUp className="h-3 w-3 text-muted-foreground" />
                    <span className="text-[11px] text-muted-foreground">Conversion</span>
                  </div>
                  <p className="text-[16px] font-semibold tabular-nums text-foreground">
                    {conversion}%
                  </p>
                </div>
              </div>

              {/* Footer */}
              <div className="mt-4 pt-3 border-t border-border/50 flex items-center justify-between">
                <span className="text-[11px] text-muted-foreground">
                  Updated {formatDate(form.updatedAt)}
                </span>
                {form.campaignId && (
                  <span className="inline-flex items-center rounded-md border border-border/60 bg-muted/50 px-1.5 py-0.5 text-[10px] font-medium text-foreground/70">
                    Campaign linked
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </motion.div>

      {/* Delete confirm dialog */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this form?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove &ldquo;{deleteTarget?.name}&rdquo; and all its
              submissions. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDelete}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  );
}
