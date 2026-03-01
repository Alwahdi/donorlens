'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  DataTable,
  Button,
  Progress,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  type ActionDef,
  type BulkActionDef,
  type ColumnDef,
} from '@dl/ui/components/ui';
import {
  Plus,
  Eye,
  Pencil,
  Trash2,
  Download,
  TrendingUp,
  Calendar,
  Target,
  Sparkles,
  ArrowRight,
  Users,
  CheckCircle2,
  PauseCircle,
  FileEdit,
  Megaphone,
  Play,
  Pause,
  Link as LinkIcon,
  LayoutGrid,
  List,
  MoreHorizontal,
  Copy,
  ExternalLink,
  Image as ImageIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { StatCard } from '@/components/ui/stat-card';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@dl/ui/lib/utils';
import { formatCurrency, formatDate } from '@/lib/format';
import { containerVariants, itemVariants } from '@/lib/motion';
import {
  useCampaignListQuery,
  useCampaignMutations,
  type Campaign,
  type CampaignStatus,
} from '@dl/api';
import { AddCampaignSheet } from '@/components/campaigns/add-campaign-sheet';
import { usePermissions } from '@/hooks/usePermissions';
import { Permission } from '@/lib/permissions';

function calculateProgress(raised: number, goal: number): number {
  return goal > 0 ? Math.min((raised / goal) * 100, 100) : 0;
}

const STATUS_CONFIG: Record<
  CampaignStatus,
  {
    label: string;
    variant: 'success' | 'info' | 'secondary' | 'warning';
    dot: string;
    badge: string;
    icon: React.ElementType;
  }
> = {
  active: {
    label: 'Active',
    variant: 'success',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
    icon: TrendingUp,
  },
  completed: {
    label: 'Completed',
    variant: 'info',
    dot: 'bg-sky-500',
    badge: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20',
    icon: CheckCircle2,
  },
  draft: {
    label: 'Draft',
    variant: 'secondary',
    dot: 'bg-slate-400',
    badge: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
    icon: FileEdit,
  },
  paused: {
    label: 'Paused',
    variant: 'warning',
    dot: 'bg-amber-500',
    badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
    icon: PauseCircle,
  },
};

const TYPE_COLORS: Record<string, string> = {
  Annual: 'bg-primary/10 text-primary border-primary/15',
  Special: 'bg-violet-500/10 text-violet-700 dark:text-violet-400 border-violet-500/15',
  Program: 'bg-teal-500/10 text-teal-700 dark:text-teal-400 border-teal-500/15',
  Capital: 'bg-orange-500/10 text-orange-700 dark:text-orange-400 border-orange-500/15',
};

function getListInsight(campaigns: Campaign[]): React.ReactNode | null {
  const active = campaigns.filter((c) => c.status === 'active');
  if (active.length === 0) return null;

  const closest = active
    .filter((c) => c.goalAmount > 0)
    .sort((a, b) => {
      const pctA = a.raisedAmount / a.goalAmount;
      const pctB = b.raisedAmount / b.goalAmount;
      return pctB - pctA;
    })[0];

  if (!closest) return null;

  const pct = (closest.raisedAmount / closest.goalAmount) * 100;
  const remaining = closest.goalAmount - closest.raisedAmount;

  if (pct >= 100) {
    return (
      <>
        <span className="font-semibold text-foreground">{closest.name}</span> has exceeded its goal
        by {formatCurrency(closest.raisedAmount - closest.goalAmount)}! Consider sending a thank-you
        update to all {closest.donorCount} donors.
      </>
    );
  }

  if (pct >= 80) {
    return (
      <>
        <span className="font-semibold text-foreground">{closest.name}</span> is {pct.toFixed(0)}%
        to goal — only <span className="font-semibold text-foreground">{formatCurrency(remaining)}</span>{' '}
        remaining. A targeted push could close it soon.
      </>
    );
  }

  const totalRaised = active.reduce((s, c) => s + c.raisedAmount, 0);
  const totalGoal = active.reduce((s, c) => s + c.goalAmount, 0);
  const overallPct = totalGoal > 0 ? ((totalRaised / totalGoal) * 100).toFixed(0) : '0';

  return (
    <>
      Your {active.length} active campaign{active.length > 1 ? 's have' : ' has'} raised{' '}
      <span className="font-semibold text-foreground">{formatCurrency(totalRaised)}</span> total ({overallPct}%
      of combined goals).{' '}
      <span className="font-semibold text-foreground">{closest.name}</span> leads at {pct.toFixed(0)}% progress.
    </>
  );
}

export default function CampaignsPage() {
  const router = useRouter();
  const [globalFilter, setGlobalFilter] = useState('');
  const [tab, setTab] = useState('overview');
  const [viewMode, setViewMode] = useState<'table' | 'gallery'>('gallery');
  const [editCampaign, setEditCampaign] = useState<Campaign | undefined>(undefined);
  const [editOpen, setEditOpen] = useState(false);

  const { data: campaigns = [], isLoading } = useCampaignListQuery({ limit: 100 });
  const { update, remove, clone } = useCampaignMutations();
  const { can } = usePermissions();
  const canCreate = can(Permission.CAMPAIGN_CREATE);
  const canDelete = can(Permission.CAMPAIGN_DELETE);

  useEffect(() => {
    const hasMilestone = campaigns.some(
      (c) => c.status !== 'draft' && c.raisedAmount >= c.goalAmount && c.goalAmount > 0
    );
    if (!hasMilestone) return;
    const timer = setTimeout(async () => {
      const confetti = (await import('canvas-confetti')).default;
      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.5 },
        colors: ['#133F71', '#4d9ef5', '#22c55e'],
      });
    }, 1200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeCampaigns = campaigns.filter((c) => c.status === 'active').length;
  const totalRaised = campaigns.reduce((sum, c) => sum + c.raisedAmount, 0);
  const totalGoal = campaigns.reduce((sum, c) => sum + c.goalAmount, 0);
  const overallProgress = totalGoal > 0 ? (totalRaised / totalGoal) * 100 : 0;
  const totalDonors = campaigns.reduce((sum, c) => sum + c.donorCount, 0);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { active: 0, completed: 0, draft: 0, paused: 0 };
    for (const c of campaigns) counts[c.status] = (counts[c.status] ?? 0) + 1;
    return counts;
  }, [campaigns]);

  const changeStatus = (c: Campaign, status: CampaignStatus) =>
    update.mutate(
      { id: c.id, data: { status } },
      {
        onSuccess: () =>
          toast.success(
            status === 'active'
              ? `${c.name} is now live!`
              : status === 'paused'
                ? `${c.name} paused`
                : status === 'completed'
                  ? `${c.name} marked complete`
                  : `${c.name} updated`
          ),
        onError: (err: any) => toast.error(err.message || 'Failed to update'),
      }
    );

  const handleDelete = (c: Campaign) => {
    if (!window.confirm(`Delete "${c.name}"? This action cannot be undone.`)) return;
    remove.mutate(c.id, {
      onSuccess: () => toast.success(`${c.name} deleted`),
      onError: (err: any) => toast.error(err.message || 'Failed to delete campaign'),
    });
  };

  const handleClone = (c: Campaign) => {
    clone.mutate(c.id, {
      onSuccess: (cloned) => toast.success(`Created "${cloned.name}" as draft`),
      onError: (err: any) => toast.error(err.message || 'Failed to clone campaign'),
    });
  };

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    (typeof window !== 'undefined' ? window.location.origin : '');

  const rowActions: ActionDef<Campaign>[] = [
    {
      id: 'view',
      label: 'View Details',
      icon: Eye,
      onAction: (c) => router.push(`/dashboard/campaigns/${c.id}`),
    },
    {
      id: 'edit',
      label: 'Edit Campaign',
      icon: Pencil,
      onAction: (c) => {
        setEditCampaign(c);
        setEditOpen(true);
      },
    },
    {
      id: 'clone',
      label: 'Duplicate',
      icon: Copy,
      onAction: handleClone,
    },
    {
      id: 'launch',
      label: 'Launch Campaign',
      icon: Play,
      isAvailable: (c) => c.status === 'draft',
      onAction: (c) => changeStatus(c, 'active' as CampaignStatus),
    },
    {
      id: 'pause',
      label: 'Pause Campaign',
      icon: Pause,
      isAvailable: (c) => c.status === 'active',
      onAction: (c) => changeStatus(c, 'paused' as CampaignStatus),
    },
    {
      id: 'resume',
      label: 'Resume Campaign',
      icon: Play,
      isAvailable: (c) => c.status === 'paused',
      onAction: (c) => changeStatus(c, 'active' as CampaignStatus),
    },
    {
      id: 'copy-link',
      label: 'Copy Public Link',
      icon: LinkIcon,
      onAction: (c) => {
        navigator.clipboard
          .writeText(`${appUrl}/c/${c.slug}`)
          .then(() => toast.success('Link copied!'))
          .catch(() => toast.error('Failed to copy'));
      },
    },
    ...(canDelete
      ? [
          {
            id: 'delete',
            label: 'Delete Campaign',
            icon: Trash2,
            variant: 'destructive' as const,
            onAction: handleDelete,
          },
        ]
      : []),
  ];

  const bulkActions: BulkActionDef<Campaign>[] = [
    {
      id: 'export',
      label: 'Export Selected',
      icon: Download,
      onAction: (rows) => {
        const headers = ['Name', 'Status', 'Type', 'Goal', 'Raised', 'Donors', 'Start Date', 'End Date'];
        const csvRows = rows.map(r =>
          [r.name, r.status, r.type, r.goalAmount, r.raisedAmount, r.donorCount, r.startDate, r.endDate].join(',')
        );
        const csv = [headers.join(','), ...csvRows].join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `campaigns-export-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success(`Exported ${rows.length} campaigns`);
      },
    },
    ...(canDelete
      ? [
          {
            id: 'delete-all',
            label: 'Delete Selected',
            icon: Trash2,
            variant: 'destructive' as const,
            onAction: (rows: Campaign[]) => {
              if (!window.confirm(`Delete ${rows.length} campaigns? This cannot be undone.`)) return;
              rows.forEach((c) => remove.mutate(c.id));
              toast.success(`Deleting ${rows.length} campaigns`);
            },
          },
        ]
      : []),
  ];

  const columns: ColumnDef<Campaign>[] = [
    {
      accessorKey: 'name',
      header: 'Campaign',
      cell: ({ row }) => {
        const c = row.original;
        const typeCls = c.type
          ? (TYPE_COLORS[c.type] ?? 'bg-muted text-muted-foreground border-border')
          : null;
        return (
          <div className="flex flex-col gap-1 py-0.5">
            <span className="text-[13px] font-semibold text-foreground leading-tight">
              {c.name}
            </span>
            {c.type && typeCls && (
              <span
                className={cn(
                  'inline-flex w-fit items-center rounded border px-1.5 py-0.5 text-[10px] font-medium leading-none',
                  typeCls
                )}
              >
                {c.type}
              </span>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: 'status',
      header: 'Status',
      meta: {
        type: 'enum' as const,
        filterOptions: Object.entries(STATUS_CONFIG).map(([value, { label }]) => ({
          label,
          value,
        })),
      },
      cell: ({ row }) => {
        const cfg = STATUS_CONFIG[row.original.status];
        return (
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium',
              cfg.badge
            )}
          >
            <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} />
            {cfg.label}
          </span>
        );
      },
    },
    {
      id: 'progress',
      header: 'Progress',
      cell: ({ row }) => {
        const c = row.original;
        const pct = calculateProgress(c.raisedAmount, c.goalAmount);
        const isOverGoal = pct >= 100;
        return (
          <div className="flex flex-col gap-1.5 min-w-[200px]">
            <div className="flex items-center justify-between gap-2 text-[12px]">
              <span className="font-semibold tabular-nums text-foreground">
                {formatCurrency(c.raisedAmount)}
              </span>
              <span className="text-muted-foreground">of {formatCurrency(c.goalAmount)}</span>
            </div>
            <Progress
              value={pct}
              className={cn(
                'h-1.5',
                isOverGoal
                  ? '[&>div]:bg-gradient-to-r [&>div]:from-emerald-400 [&>div]:to-emerald-600'
                  : ''
              )}
            />
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span
                className={cn(
                  'font-medium',
                  isOverGoal && 'font-bold text-emerald-600 dark:text-emerald-400'
                )}
              >
                {pct.toFixed(0)}%
              </span>
              <span>{c.donorCount} donors</span>
            </div>
          </div>
        );
      },
    },
    {
      id: 'dates',
      header: 'Duration',
      cell: ({ row }) => {
        const c = row.original;
        return (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-1.5 text-[12px] text-foreground">
              <Calendar className="h-3 w-3 shrink-0 text-muted-foreground" />
              <span className="tabular-nums">{c.startDate ? formatDate(c.startDate) : '—'}</span>
            </div>
            {c.endDate && (
              <span className="text-[11px] text-muted-foreground tabular-nums pl-[18px]">
                → {formatDate(c.endDate)}
              </span>
            )}
          </div>
        );
      },
    },
    {
      id: 'avg',
      header: 'Avg / Donor',
      cell: ({ row }) => {
        const c = row.original;
        const avg = c.donorCount > 0 ? c.raisedAmount / c.donorCount : 0;
        return (
          <div className="flex flex-col gap-0.5">
            <span className="text-[13px] font-semibold tabular-nums text-foreground">
              {c.donorCount > 0 ? formatCurrency(avg) : '—'}
            </span>
            {c.donorCount > 0 && (
              <span className="text-[11px] text-muted-foreground">per donor</span>
            )}
          </div>
        );
      },
    },
  ];

  const insightNode = getListInsight(campaigns);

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
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Campaigns</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {activeCampaigns} active · {campaigns.length} total
          </p>
        </div>
        {canCreate && (
          <Button size="sm" onClick={() => router.push('/campaigns/new')}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Create Campaign
          </Button>
        )}
      </motion.div>

      {/* Tabs */}
      <motion.div variants={itemVariants}>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList variant="underline" className="w-full justify-start">
            <TabsTrigger value="overview" variant="underline">
              Overview
            </TabsTrigger>
            <TabsTrigger value="campaigns" variant="underline">
              All Campaigns
            </TabsTrigger>
            <TabsTrigger value="goals" variant="underline">
              Goals
            </TabsTrigger>
          </TabsList>

          {/* ── Overview ─────────────────────────────────────────── */}
          <TabsContent value="overview" className="space-y-5">
            {/* AI Insight — data-driven */}
            {insightNode && (
              <div className="relative overflow-hidden rounded-lg border border-primary/[0.18] bg-primary/[0.03] px-4 py-3">
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-primary/[0.06] via-transparent to-transparent" />
                <div className="relative flex items-start gap-3">
                  <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/10">
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-primary/80 mb-0.5">
                      AI Insight
                    </p>
                    <p className="text-[12px] leading-relaxed text-muted-foreground">
                      {insightNode}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* KPI cards — no fake trends */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                title="Active Campaigns"
                value={activeCampaigns}
                icon={Megaphone}
                delay={0}
              />
              <StatCard
                title="Total Raised"
                value={formatCurrency(totalRaised)}
                icon={TrendingUp}
                delay={0.05}
              />
              <StatCard
                title="Total Goal"
                value={formatCurrency(totalGoal)}
                icon={Target}
                delay={0.1}
              />
              <StatCard
                title="Overall Progress"
                value={`${overallProgress.toFixed(0)}%`}
                icon={Users}
                subtitle={`${totalDonors.toLocaleString()} total donors`}
                delay={0.15}
              />
            </div>

            {/* Status breakdown */}
            <div className="grid gap-3 sm:grid-cols-4">
              {(
                Object.entries(STATUS_CONFIG) as [
                  CampaignStatus,
                  (typeof STATUS_CONFIG)[CampaignStatus],
                ][]
              ).map(([key, cfg]) => {
                const count = statusCounts[key] ?? 0;
                const Icon = cfg.icon;
                return (
                  <div key={key} className="rounded-lg border border-border/60 bg-card px-4 py-3">
                    <div className="flex items-center gap-2 mb-1">
                      <Icon
                        className={cn(
                          'h-3.5 w-3.5',
                          key === 'active'
                            ? 'text-emerald-500'
                            : key === 'completed'
                              ? 'text-sky-500'
                              : key === 'paused'
                                ? 'text-amber-500'
                                : 'text-slate-400'
                        )}
                      />
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {cfg.label}
                      </span>
                    </div>
                    <p className="text-[22px] font-bold tabular-nums text-foreground">{count}</p>
                  </div>
                );
              })}
            </div>
          </TabsContent>

          {/* ── All Campaigns ─────────────────────────────────────── */}
          <TabsContent value="campaigns" className="space-y-3">
            {/* View toggle */}
            <div className="flex items-center justify-between">
              <p className="text-[12px] text-muted-foreground">
                {campaigns.length} campaign{campaigns.length !== 1 ? 's' : ''}
              </p>
              <div className="flex items-center rounded-lg border border-border/60 bg-muted/30 p-0.5">
                <button
                  onClick={() => setViewMode('gallery')}
                  className={cn(
                    'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12px] font-medium transition-all',
                    viewMode === 'gallery'
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  Gallery
                </button>
                <button
                  onClick={() => setViewMode('table')}
                  className={cn(
                    'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12px] font-medium transition-all',
                    viewMode === 'table'
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <List className="h-3.5 w-3.5" />
                  Table
                </button>
              </div>
            </div>

            {campaigns.length === 0 && !isLoading ? (
              <EmptyState
                icon={Megaphone}
                title="No campaigns yet"
                description="Create your first fundraising campaign to get started"
                action={
                  <Button size="sm" onClick={() => router.push('/campaigns/new')}>
                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                    Create Campaign
                  </Button>
                }
              />
            ) : viewMode === 'table' ? (
              <DataTable
                columns={columns}
                data={campaigns}
                globalFilter={globalFilter}
                onGlobalFilterChange={setGlobalFilter}
                enableRowSelection
                actions={rowActions}
                bulkActions={bulkActions}
                enableContextMenu
                pagination={{ pageIndex: 0, pageSize: 10, pageSizeOptions: [10, 20, 50] }}
                onRowClick={(c) => router.push(`/dashboard/campaigns/${c.id}`)}
                loading={isLoading}
                emptyState={
                  <EmptyState
                    icon={Megaphone}
                    title="No campaigns yet"
                    description="Create your first fundraising campaign to get started"
                    action={
                      <Button size="sm" onClick={() => router.push('/campaigns/new')}>
                        <Plus className="mr-1.5 h-3.5 w-3.5" />
                        Create Campaign
                      </Button>
                    }
                  />
                }
                density="normal"
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {campaigns.map((c) => {
                  const pct = calculateProgress(c.raisedAmount, c.goalAmount);
                  const isOverGoal = pct >= 100;
                  const cfg = STATUS_CONFIG[c.status];
                  const typeCls = c.type
                    ? (TYPE_COLORS[c.type] ?? 'bg-muted text-muted-foreground border-border')
                    : null;
                  const avg = c.donorCount > 0 ? c.raisedAmount / c.donorCount : 0;

                  return (
                    <motion.div
                      key={c.id}
                      variants={itemVariants}
                      className="group relative flex flex-col overflow-hidden rounded-xl border border-border/60 bg-card transition-all hover:border-border hover:shadow-md cursor-pointer"
                      onClick={() => router.push(`/dashboard/campaigns/${c.id}`)}
                    >
                      {/* Image / gradient header */}
                      <div className="relative h-36 overflow-hidden bg-gradient-to-br from-primary/8 via-primary/4 to-transparent">
                        {c.imageUrl ? (
                          <img
                            src={c.imageUrl}
                            alt={c.name}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center">
                            <ImageIcon className="h-10 w-10 text-muted-foreground/20" />
                          </div>
                        )}
                        {/* Status badge overlay */}
                        <div className="absolute top-2.5 left-2.5">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium backdrop-blur-sm bg-background/80',
                              cfg.badge
                            )}
                          >
                            <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} />
                            {cfg.label}
                          </span>
                        </div>
                        {/* Actions menu */}
                        <div className="absolute top-2.5 right-2.5 opacity-0 group-hover:opacity-100 transition-opacity">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                onClick={(e) => e.stopPropagation()}
                                className="flex h-7 w-7 items-center justify-center rounded-md bg-background/80 backdrop-blur-sm border border-border/40 text-muted-foreground hover:text-foreground transition-colors"
                              >
                                <MoreHorizontal className="h-3.5 w-3.5" />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                              <DropdownMenuItem
                                onClick={() => router.push(`/dashboard/campaigns/${c.id}`)}
                              >
                                <Eye className="mr-2 h-3.5 w-3.5" />
                                View Details
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => {
                                  setEditCampaign(c);
                                  setEditOpen(true);
                                }}
                              >
                                <Pencil className="mr-2 h-3.5 w-3.5" />
                                Edit
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleClone(c)}>
                                <Copy className="mr-2 h-3.5 w-3.5" />
                                Duplicate
                              </DropdownMenuItem>
                              {c.status === 'draft' && (
                                <DropdownMenuItem
                                  onClick={() => changeStatus(c, 'active' as CampaignStatus)}
                                >
                                  <Play className="mr-2 h-3.5 w-3.5" />
                                  Launch
                                </DropdownMenuItem>
                              )}
                              {c.status === 'active' && (
                                <DropdownMenuItem
                                  onClick={() => changeStatus(c, 'paused' as CampaignStatus)}
                                >
                                  <Pause className="mr-2 h-3.5 w-3.5" />
                                  Pause
                                </DropdownMenuItem>
                              )}
                              {c.status === 'paused' && (
                                <DropdownMenuItem
                                  onClick={() => changeStatus(c, 'active' as CampaignStatus)}
                                >
                                  <Play className="mr-2 h-3.5 w-3.5" />
                                  Resume
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => {
                                  navigator.clipboard
                                    .writeText(`${appUrl}/c/${c.slug}`)
                                    .then(() => toast.success('Link copied!'))
                                    .catch(() => toast.error('Failed to copy'));
                                }}
                              >
                                <Copy className="mr-2 h-3.5 w-3.5" />
                                Copy Link
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => window.open(`${appUrl}/c/${c.slug}`, '_blank')}
                              >
                                <ExternalLink className="mr-2 h-3.5 w-3.5" />
                                Open Public Page
                              </DropdownMenuItem>
                              {canDelete && (
                                <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    className="text-destructive focus:text-destructive"
                                    onClick={() => handleDelete(c)}
                                  >
                                    <Trash2 className="mr-2 h-3.5 w-3.5" />
                                    Delete
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                        {/* Progress overlay at bottom of image */}
                        <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/40 to-transparent" />
                        <div className="absolute bottom-2 left-2.5 right-2.5">
                          <Progress
                            value={pct}
                            className={cn(
                              'h-1.5 bg-white/20',
                              isOverGoal
                                ? '[&>div]:bg-gradient-to-r [&>div]:from-emerald-400 [&>div]:to-emerald-500'
                                : '[&>div]:bg-white/90'
                            )}
                          />
                        </div>
                      </div>

                      {/* Card body */}
                      <div className="flex flex-1 flex-col gap-3 p-4">
                        {/* Title + type */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <h3 className="text-[14px] font-semibold text-foreground leading-snug truncate">
                              {c.name}
                            </h3>
                            <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                              {c.type && typeCls && (
                                <span
                                  className={cn(
                                    'inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium leading-none',
                                    typeCls
                                  )}
                                >
                                  {c.type}
                                </span>
                              )}
                              {c.startDate && (
                                <span className="text-[10px] text-muted-foreground">
                                  {formatDate(c.startDate)}
                                  {c.endDate ? ` – ${formatDate(c.endDate)}` : ''}
                                </span>
                              )}
                            </div>
                          </div>
                          <span
                            className={cn(
                              'text-[18px] font-bold tabular-nums shrink-0',
                              isOverGoal
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-foreground'
                            )}
                          >
                            {pct.toFixed(0)}%
                          </span>
                        </div>

                        {/* Fundraising stats */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[12px]">
                            <span className="font-semibold tabular-nums text-foreground">
                              {formatCurrency(c.raisedAmount)}
                            </span>
                            <span className="text-muted-foreground">
                              of {formatCurrency(c.goalAmount)}
                            </span>
                          </div>
                          <Progress
                            value={pct}
                            className={cn(
                              'h-1.5',
                              isOverGoal
                                ? '[&>div]:bg-gradient-to-r [&>div]:from-emerald-400 [&>div]:to-emerald-600'
                                : ''
                            )}
                          />
                        </div>

                        {/* Bottom stats row */}
                        <div className="mt-auto flex items-center gap-3 border-t border-border/40 pt-3">
                          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                            <Users className="h-3 w-3" />
                            <span className="tabular-nums font-medium">{c.donorCount}</span> donors
                          </div>
                          {c.donorCount > 0 && (
                            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                              <TrendingUp className="h-3 w-3" />
                              <span className="tabular-nums font-medium">
                                {formatCurrency(avg)}
                              </span>{' '}
                              avg
                            </div>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* ── Goals ─────────────────────────────────────────────── */}
          <TabsContent value="goals" className="space-y-3">
            {campaigns.length === 0 ? (
              <EmptyState
                icon={Target}
                title="No campaigns yet"
                description="Create campaigns to track goals here"
              />
            ) : (
              campaigns
                .filter((c) => c.goalAmount > 0)
                .sort(
                  (a, b) =>
                    calculateProgress(b.raisedAmount, b.goalAmount) -
                    calculateProgress(a.raisedAmount, a.goalAmount)
                )
                .map((c) => {
                  const pct = calculateProgress(c.raisedAmount, c.goalAmount);
                  const isOverGoal = pct >= 100;
                  const cfg = STATUS_CONFIG[c.status];
                  const typeCls = c.type
                    ? (TYPE_COLORS[c.type] ?? 'bg-muted text-muted-foreground border-border')
                    : null;
                  return (
                    <div
                      key={c.id}
                      className="flex flex-col gap-3 rounded-lg border border-border/60 bg-card p-4 cursor-pointer transition-colors hover:bg-muted/30"
                      onClick={() => router.push(`/dashboard/campaigns/${c.id}`)}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[13px] font-semibold text-foreground">
                              {c.name}
                            </span>
                            {c.type && typeCls && (
                              <span
                                className={cn(
                                  'inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium',
                                  typeCls
                                )}
                              >
                                {c.type}
                              </span>
                            )}
                            <span
                              className={cn(
                                'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium',
                                cfg.badge
                              )}
                            >
                              <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} />
                              {cfg.label}
                            </span>
                          </div>
                          {c.startDate && (
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              {formatDate(c.startDate)}
                              {c.endDate ? ` → ${formatDate(c.endDate)}` : ''}
                            </p>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <p
                            className={cn(
                              'text-[18px] font-bold tabular-nums',
                              isOverGoal
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-foreground'
                            )}
                          >
                            {pct.toFixed(0)}%
                          </p>
                          <p className="text-[11px] text-muted-foreground">{c.donorCount} donors</p>
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <Progress
                          value={pct}
                          className={cn(
                            'h-2',
                            isOverGoal
                              ? '[&>div]:bg-gradient-to-r [&>div]:from-emerald-400 [&>div]:to-emerald-600'
                              : ''
                          )}
                        />
                        <div className="flex items-center justify-between text-[12px] text-muted-foreground">
                          <span className="font-semibold text-foreground tabular-nums">
                            {formatCurrency(c.raisedAmount)} raised
                          </span>
                          <span className="tabular-nums">goal: {formatCurrency(c.goalAmount)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })
            )}
          </TabsContent>
        </Tabs>
      </motion.div>

      {/* Edit Campaign Sheet */}
      <AddCampaignSheet
        open={editOpen}
        onClose={() => {
          setEditOpen(false);
          setEditCampaign(undefined);
        }}
        campaign={editCampaign}
      />
    </motion.div>
  );
}
