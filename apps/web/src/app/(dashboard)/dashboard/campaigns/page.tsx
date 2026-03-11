'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { motion, AnimatePresence } from 'framer-motion';
import {
  DataTable,
  Button,
  Progress,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  CurrencyCell,
  type ColumnDef,
} from '@dl/ui/components/ui';
import {
  Plus,
  Eye,
  Pencil,
  Trash2,
  Calendar,
  Users,
  Play,
  Pause,
  Copy,
  ExternalLink,
  LayoutGrid,
  List,
  MoreHorizontal,
  Search,
  X,
  ArrowUpRight,
  ArrowUpDown,
  Bookmark,
  FileStack,
  Sparkles,
} from 'lucide-react';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@dl/ui/components/ui/tabs';
import { Input } from '@dl/ui/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@dl/ui/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@dl/ui/lib/utils';
import { formatCurrency, formatDate } from '@/lib/format';
import { containerVariants, itemVariants } from '@/lib/motion';
import {
  useCampaignListQuery,
  useCampaignTemplatesQuery,
  useCampaignMutations,
  type Campaign,
  type CampaignStatus,
  type CampaignType,
  type CampaignListFilters,
} from '@dl/api';
import { AddCampaignSheet } from '@/components/campaigns/add-campaign-sheet';
import { usePermissions } from '@/hooks/usePermissions';
import { Permission } from '@/lib/permissions';
import { useActions, useActionDeps } from '@/lib/actions';
import { campaignCapabilities } from '@/lib/actions/modules/campaigns';
import { narrateCampaignPortfolio } from '@/lib/campaign-nlp';
import { toast } from 'sonner';
import { useSavedViews } from '@/hooks/useSavedViews';

function calculateProgress(raised: number, goal: number): number {
  return goal > 0 ? Math.min((raised / goal) * 100, 100) : 0;
}

const STATUS_CONFIG: Record<
  CampaignStatus,
  { label: string; dot: string; badge: string; ring: string }
> = {
  active: {
    label: 'Active',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
    ring: 'text-emerald-500',
  },
  completed: {
    label: 'Completed',
    dot: 'bg-sky-500',
    badge: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20',
    ring: 'text-sky-500',
  },
  draft: {
    label: 'Draft',
    dot: 'bg-slate-400',
    badge: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
    ring: 'text-slate-400',
  },
  paused: {
    label: 'Paused',
    dot: 'bg-amber-500',
    badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
    ring: 'text-amber-500',
  },
};

const TYPE_COLORS: Record<string, string> = {
  Annual: 'bg-primary/10 text-primary border-primary/15',
  Special: 'bg-violet-500/10 text-violet-700 dark:text-violet-400 border-violet-500/15',
  Program: 'bg-teal-500/10 text-teal-700 dark:text-teal-400 border-teal-500/15',
  Capital: 'bg-orange-500/10 text-orange-700 dark:text-orange-400 border-orange-500/15',
};

type StatusFilter = CampaignStatus | 'all';

/** SVG radial progress ring */
function ProgressRing({
  pct,
  size = 52,
  stroke = 3.5,
  className,
}: {
  pct: number;
  size?: number;
  stroke?: number;
  className?: string;
}) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (Math.min(pct, 100) / 100) * circ;
  return (
    <svg width={size} height={size} className={cn('-rotate-90', className)}>
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth={stroke}
        className="text-border/60"
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="currentColor"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={offset}
        className={cn(
          'transition-all duration-700 ease-out',
          pct >= 100
            ? 'text-emerald-500'
            : pct >= 60
              ? 'text-blue-500'
              : pct > 0
                ? 'text-amber-500'
                : 'text-muted-foreground/20'
        )}
      />
    </svg>
  );
}

export default function CampaignsPage() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [typeFilter, setTypeFilter] = useState<CampaignType | 'all'>('all');
  const [sortBy, setSortBy] = useState<CampaignListFilters['sortBy']>('created_at');
  const [sortOrder, setSortOrder] = useState<CampaignListFilters['sortOrder']>('desc');
  const [viewMode, setViewMode] = useState<'gallery' | 'table'>('gallery');
  const [activeTab, setActiveTab] = useState<'campaigns' | 'templates'>('campaigns');
  const [deleteTemplateId, setDeleteTemplateId] = useState<string | null>(null);
  const [saveTemplateTarget, setSaveTemplateTarget] = useState<Campaign | null>(null);
  const [saveTemplateName, setSaveTemplateName] = useState('');
  const [createFromTemplateTarget, setCreateFromTemplateTarget] = useState<Campaign | null>(null);
  const [createFromTemplateName, setCreateFromTemplateName] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  const serverFilters: CampaignListFilters = useMemo(
    () => ({
      limit: 100,
      ...(statusFilter !== 'all' && { status: statusFilter }),
      ...(typeFilter !== 'all' && { type: typeFilter }),
      sortBy,
      sortOrder,
    }),
    [statusFilter, typeFilter, sortBy, sortOrder]
  );

  const { data: rawCampaigns, isLoading } = useCampaignListQuery(serverFilters);
  const campaigns = rawCampaigns ?? [];
  const { data: rawTemplates, isLoading: templatesLoading } = useCampaignTemplatesQuery();
  const templates = rawTemplates ?? [];
  const {
    update,
    remove,
    clone,
    bulkStatusChange,
    saveAsTemplate,
    createFromTemplate,
    deleteTemplate,
  } = useCampaignMutations();
  const { can } = usePermissions();
  const canCreate = can(Permission.CAMPAIGN_CREATE);
  const canDelete = can(Permission.CAMPAIGN_DELETE);

  const actionDeps = useActionDeps({
    mutations: { update, remove, clone, bulkStatusChange, saveAsTemplate },
  });
  const { sheetState } = actionDeps;
  const { forRow, forBulk } = useActions(campaignCapabilities);
  const rowActions = useMemo(() => forRow(actionDeps), [forRow, actionDeps]);
  const bulkActions = useMemo(() => forBulk(actionDeps), [forBulk, actionDeps]);

  const savedViews = useSavedViews('campaigns', () => ({
    sorting: [],
    columnFilters: [],
    globalFilter: search ?? '',
    columnVisibility: {},
    columnOrder: [],
    pagination: { pageIndex: 0, pageSize: 20 },
  }));

  const execAction = (actionId: string, campaign: Campaign) => {
    if (actionId === 'save-template') {
      setSaveTemplateName(campaign.name);
      setSaveTemplateTarget(campaign);
      return;
    }
    const action = campaignCapabilities.groups
      .flatMap((g) => g.actions)
      .find((a) => a.id === actionId);
    if (action) action.execute(campaign, actionDeps);
  };

  const handleSaveAsTemplate = () => {
    if (!saveTemplateTarget || !saveTemplateName.trim()) return;
    saveAsTemplate.mutate(
      { id: saveTemplateTarget.id, data: { templateName: saveTemplateName.trim() } },
      {
        onSuccess: () => {
          toast.success(`Saved "${saveTemplateName.trim()}" as template`);
          setSaveTemplateTarget(null);
        },
        onError: (err: Error) => toast.error(err.message || 'Failed to save template'),
      }
    );
  };

  const openCreateFromTemplate = (template: Campaign) => {
    setCreateFromTemplateName(`${template.name} (copy)`);
    setCreateFromTemplateTarget(template);
  };

  const handleCreateFromTemplate = () => {
    if (!createFromTemplateTarget || !createFromTemplateName.trim()) return;
    createFromTemplate.mutate(
      {
        templateId: createFromTemplateTarget.id,
        overrides: {
          name: createFromTemplateName.trim(),
          type: createFromTemplateTarget.type,
          goal_amount: createFromTemplateTarget.goalAmount,
          start_date: new Date().toISOString().split('T')[0]!,
          status: 'draft',
        },
      },
      {
        onSuccess: (created) => {
          toast.success(`Created "${created.name}" from template`);
          setCreateFromTemplateTarget(null);
          setActiveTab('campaigns');
          router.push(`/dashboard/campaigns/${created.id}`);
        },
        onError: (err: Error) => toast.error(err.message || 'Failed to create from template'),
      }
    );
  };

  const handleDeleteTemplate = () => {
    if (!deleteTemplateId) return;
    deleteTemplate.mutate(deleteTemplateId, {
      onSuccess: () => {
        toast.success('Template deleted');
        setDeleteTemplateId(null);
      },
      onError: (err: Error) => toast.error(err.message || 'Failed to delete template'),
    });
  };

  // Keyboard shortcut: / to focus search
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        !e.metaKey &&
        !e.ctrlKey &&
        document.activeElement?.tagName !== 'INPUT'
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === 'Escape') {
        searchRef.current?.blur();
        setSearch('');
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  // Confetti for goal milestones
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

  // NLP-narrated portfolio summary
  const narration = useMemo(() => narrateCampaignPortfolio(campaigns), [campaigns]);

  // Fetch all campaigns (no status filter) for counts
  const { data: allCampaigns = [] } = useCampaignListQuery({ limit: 100 });
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: 0, active: 0, completed: 0, draft: 0, paused: 0 };
    for (const c of allCampaigns) {
      counts[c.status] = (counts[c.status] ?? 0) + 1;
      counts.all++;
    }
    return counts;
  }, [allCampaigns]);

  // Best-performing active campaign for spotlight
  const spotlight = useMemo(() => {
    const active = campaigns.filter((c) => c.status === 'active' && c.goalAmount > 0);
    if (!active.length) return null;
    return active.sort(
      (a, b) =>
        calculateProgress(b.raisedAmount, b.goalAmount) -
        calculateProgress(a.raisedAmount, a.goalAmount)
    )[0]!;
  }, [campaigns]);

  // Client-side search over server-filtered results
  const filtered = useMemo(() => {
    if (!search) return campaigns;
    const q = search.toLowerCase();
    return campaigns.filter((c) => c.name.toLowerCase().includes(q));
  }, [campaigns, search]);

  // For gallery: exclude spotlight from grid if showing it above
  const gridCampaigns = useMemo(() => {
    if (!spotlight || statusFilter !== 'all' || search) return filtered;
    return filtered.filter((c) => c.id !== spotlight.id);
  }, [filtered, spotlight, statusFilter, search]);

  const showSpotlight = spotlight && statusFilter === 'all' && !search;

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
          <div className="flex items-center gap-3 min-w-[220px]">
            <ProgressRing pct={pct} size={36} stroke={3} />
            <div className="flex-1">
              <div className="flex items-baseline justify-between gap-2 text-[12px]">
                <span className="font-semibold tabular-nums text-foreground">
                  {formatCurrency(c.raisedAmount)}
                </span>
                <span className="text-muted-foreground tabular-nums">
                  {formatCurrency(c.goalAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-muted-foreground mt-0.5">
                <span
                  className={cn(
                    'font-medium',
                    isOverGoal && 'text-emerald-600 dark:text-emerald-400'
                  )}
                >
                  {pct.toFixed(0)}%
                </span>
                <span>{c.donorCount} donors</span>
              </div>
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
        const avg = c.donorCount > 0 ? c.raisedAmount / c.donorCount : null;
        return <CurrencyCell amount={avg} />;
      },
    },
  ];

  const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'active', label: 'Active' },
    { value: 'draft', label: 'Draft' },
    { value: 'paused', label: 'Paused' },
    { value: 'completed', label: 'Completed' },
  ];

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Search bar — centered, browser-style */}
      <motion.div variants={itemVariants} className="flex items-center justify-center">
        <div className="relative w-full max-w-xl">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/60" />
          <input
            ref={searchRef}
            type="text"
            placeholder="Search campaigns…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={cn(
              'w-full rounded-xl border border-border/70 bg-muted/30 px-11 py-2.5 text-[13px] text-foreground placeholder:text-muted-foreground/50',
              'outline-none transition-all duration-200',
              'focus:bg-background focus:border-border focus:shadow-sm focus:ring-1 focus:ring-ring/20',
              'hover:border-border hover:bg-background/50'
            )}
          />
          {search ? (
            <button
              onClick={() => setSearch('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 flex items-center justify-center h-5 w-5 rounded-md text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd className="absolute right-3.5 top-1/2 -translate-y-1/2 hidden sm:inline-flex h-5 items-center rounded border border-border/60 bg-muted/50 px-1.5 font-mono text-[10px] text-muted-foreground/60">
              /
            </kbd>
          )}
        </div>
      </motion.div>

      {/* Header strip: narrated summary left, actions right */}
      <motion.div variants={itemVariants} className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Campaigns</h1>
          <p className="mt-0.5 text-[12px] text-muted-foreground truncate">
            {narration.headline}
            {narration.subtitle && (
              <span className="text-muted-foreground/60"> · {narration.subtitle}</span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canCreate && (
            <Button size="sm" onClick={() => router.push('/campaigns/new')}>
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              New Campaign
            </Button>
          )}
        </div>
      </motion.div>

      {/* Campaigns / Templates tabs */}
      <motion.div variants={itemVariants}>
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'campaigns' | 'templates')}>
          <TabsList variant="pills">
            <TabsTrigger value="campaigns" variant="pills">
              Campaigns
              {campaigns.length > 0 && (
                <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] tabular-nums">
                  {statusCounts.all}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="templates" variant="pills">
              <FileStack className="h-3.5 w-3.5 mr-1" />
              Templates
              {templates.length > 0 && (
                <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] tabular-nums">
                  {templates.length}
                </span>
              )}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </motion.div>

      {/* Filter bar — campaigns tab only */}
      {activeTab === 'campaigns' && (
        <motion.div variants={itemVariants} className="space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {/* Status filter */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    className={cn(
                      'flex items-center gap-2 rounded-lg border border-border/60 bg-card px-3 py-1.5 text-[13px] font-medium transition-colors',
                      'hover:border-border hover:bg-accent/30'
                    )}
                  >
                    {STATUS_FILTERS.find((f) => f.value === statusFilter)?.label ?? 'All'}
                    <span className="text-[11px] tabular-nums text-muted-foreground">
                      {statusCounts[statusFilter] ?? 0}
                    </span>
                    <svg
                      className="h-3.5 w-3.5 text-muted-foreground"
                      viewBox="0 0 16 16"
                      fill="none"
                    >
                      <path
                        d="M4 6l4 4 4-4"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-[180px]">
                  {STATUS_FILTERS.map((f) => {
                    const count = statusCounts[f.value] ?? 0;
                    return (
                      <DropdownMenuItem
                        key={f.value}
                        onClick={() => setStatusFilter(f.value)}
                        className={cn(
                          'flex items-center justify-between gap-2',
                          statusFilter === f.value && 'bg-accent'
                        )}
                      >
                        <span>{f.label}</span>
                        <span className="text-[11px] tabular-nums text-muted-foreground">
                          {count}
                        </span>
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Type filter */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    className={cn(
                      'flex items-center gap-2 rounded-lg border border-border/60 bg-card px-3 py-1.5 text-[13px] font-medium transition-colors',
                      'hover:border-border hover:bg-accent/30',
                      typeFilter !== 'all' && 'border-primary/30 bg-primary/5'
                    )}
                  >
                    {typeFilter === 'all' ? 'Type' : typeFilter}
                    <svg
                      className="h-3.5 w-3.5 text-muted-foreground"
                      viewBox="0 0 16 16"
                      fill="none"
                    >
                      <path
                        d="M4 6l4 4 4-4"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-[160px]">
                  <DropdownMenuItem
                    onClick={() => setTypeFilter('all')}
                    className={cn(typeFilter === 'all' && 'bg-accent')}
                  >
                    All Types
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  {(['Annual', 'Special', 'Program', 'Capital'] as CampaignType[]).map((t) => (
                    <DropdownMenuItem
                      key={t}
                      onClick={() => setTypeFilter(t)}
                      className={cn('flex items-center gap-2', typeFilter === t && 'bg-accent')}
                    >
                      <span
                        className={cn(
                          'h-2 w-2 rounded-full',
                          TYPE_COLORS[t]?.split(' ')[0] ?? 'bg-muted'
                        )}
                      />
                      {t}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Sort */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    className={cn(
                      'flex items-center gap-1.5 rounded-lg border border-border/60 bg-card px-3 py-1.5 text-[13px] font-medium transition-colors',
                      'hover:border-border hover:bg-accent/30'
                    )}
                  >
                    <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
                    Sort
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-[200px]">
                  {[
                    { value: 'created_at', label: 'Date Created' },
                    { value: 'name', label: 'Name' },
                    { value: 'raised_amount', label: 'Amount Raised' },
                    { value: 'goal_amount', label: 'Goal Amount' },
                    { value: 'donor_count', label: 'Donor Count' },
                    { value: 'start_date', label: 'Start Date' },
                  ].map((s) => (
                    <DropdownMenuItem
                      key={s.value}
                      onClick={() => {
                        if (sortBy === s.value) {
                          setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc');
                        } else {
                          setSortBy(s.value as CampaignListFilters['sortBy']);
                          setSortOrder('desc');
                        }
                      }}
                      className={cn(
                        'flex items-center justify-between',
                        sortBy === s.value && 'bg-accent'
                      )}
                    >
                      <span>{s.label}</span>
                      {sortBy === s.value && (
                        <span className="text-[10px] text-muted-foreground">
                          {sortOrder === 'desc' ? '↓' : '↑'}
                        </span>
                      )}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Clear filters */}
              {(statusFilter !== 'all' || typeFilter !== 'all' || sortBy !== 'created_at') && (
                <button
                  onClick={() => {
                    setStatusFilter('all');
                    setTypeFilter('all');
                    setSortBy('created_at');
                    setSortOrder('desc');
                  }}
                  className="flex items-center gap-1 text-[12px] text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X className="h-3 w-3" />
                  Clear
                </button>
              )}
            </div>

            <div className="flex items-center rounded-md border border-border/60 p-0.5">
              <button
                onClick={() => setViewMode('gallery')}
                className={cn(
                  'flex items-center justify-center rounded p-1.5 transition-colors',
                  viewMode === 'gallery'
                    ? 'bg-muted text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={cn(
                  'flex items-center justify-center rounded p-1.5 transition-colors',
                  viewMode === 'table'
                    ? 'bg-muted text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {/* Content — campaigns tab */}
      {activeTab === 'campaigns' && (
        <AnimatePresence mode="wait">
          {filtered.length === 0 && !isLoading ? (
            <motion.div key="empty" variants={itemVariants}>
              <EmptyState
                icon={LayoutGrid}
                title={statusFilter !== 'all' ? `No ${statusFilter} campaigns` : 'No campaigns yet'}
                description={
                  statusFilter !== 'all'
                    ? 'Try a different filter or create a new campaign'
                    : 'Create your first fundraising campaign to get started'
                }
                action={
                  canCreate ? (
                    <Button size="sm" onClick={() => router.push('/campaigns/new')}>
                      <Plus className="mr-1.5 h-3.5 w-3.5" />
                      New Campaign
                    </Button>
                  ) : undefined
                }
              />
            </motion.div>
          ) : viewMode === 'table' ? (
            <motion.div key="table" variants={itemVariants}>
              <DataTable
                columns={columns}
                data={filtered}
                globalFilter={search}
                onGlobalFilterChange={setSearch}
                enableUrlState
                enableRowSelection
                enableExport
                exportFilename="campaigns"
                actions={rowActions}
                bulkActions={bulkActions}
                enableContextMenu
                pagination={{ pageIndex: 0, pageSize: 20, pageSizeOptions: [10, 20, 50] }}
                onRowClick={(c) => router.push(`/dashboard/campaigns/${c.id}`)}
                loading={isLoading}
                savedViews={savedViews.views}
                activeViewId={savedViews.activeViewId}
                onSelectView={savedViews.onSelectView}
                onSaveView={savedViews.onSaveView}
                onDeleteView={savedViews.onDeleteView}
                onRenameView={savedViews.onRenameView}
                enableColumnManager
                density="normal"
              />
            </motion.div>
          ) : (
            <motion.div key="gallery" className="space-y-4" variants={containerVariants}>
              {/* Spotlight: top active campaign — full-width, horizontal layout */}
              {showSpotlight && (
                <motion.div
                  variants={itemVariants}
                  className="group relative flex overflow-hidden rounded-xl border border-border/60 bg-card cursor-pointer transition-all hover:border-border hover:shadow-md"
                  onClick={() => router.push(`/dashboard/campaigns/${spotlight.id}`)}
                >
                  {/* Left: image or gradient */}
                  <div className="relative hidden sm:block w-[280px] shrink-0 overflow-hidden bg-gradient-to-br from-primary/8 via-primary/4 to-transparent">
                    {spotlight.imageUrl ? (
                      <Image
                        src={spotlight.imageUrl}
                        alt={spotlight.name}
                        fill
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <ProgressRing
                          pct={calculateProgress(spotlight.raisedAmount, spotlight.goalAmount)}
                          size={100}
                          stroke={5}
                        />
                      </div>
                    )}
                  </div>

                  {/* Right: details */}
                  <div className="flex flex-1 flex-col justify-between p-5 min-w-0">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-emerald-600 dark:text-emerald-400">
                          Top Campaign
                        </span>
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium',
                            STATUS_CONFIG[spotlight.status].badge
                          )}
                        >
                          <span
                            className={cn(
                              'h-1 w-1 rounded-full',
                              STATUS_CONFIG[spotlight.status].dot
                            )}
                          />
                          {STATUS_CONFIG[spotlight.status].label}
                        </span>
                      </div>
                      <h2 className="text-[16px] font-semibold text-foreground leading-snug mb-1 truncate">
                        {spotlight.name}
                      </h2>
                      {spotlight.startDate && (
                        <p className="text-[11px] text-muted-foreground">
                          {formatDate(spotlight.startDate)}
                          {spotlight.endDate ? ` – ${formatDate(spotlight.endDate)}` : ''}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-end justify-between gap-6">
                      <div className="flex-1 space-y-2">
                        <div className="flex items-baseline justify-between">
                          <span className="text-[22px] font-bold tabular-nums text-foreground leading-none">
                            {formatCurrency(spotlight.raisedAmount)}
                          </span>
                          <span className="text-[12px] text-muted-foreground tabular-nums">
                            of {formatCurrency(spotlight.goalAmount)}
                          </span>
                        </div>
                        <Progress
                          value={calculateProgress(spotlight.raisedAmount, spotlight.goalAmount)}
                          className={cn(
                            'h-2',
                            spotlight.raisedAmount >= spotlight.goalAmount
                              ? '[&>div]:bg-gradient-to-r [&>div]:from-emerald-400 [&>div]:to-emerald-600'
                              : ''
                          )}
                        />
                        <div className="flex items-center gap-4 text-[11px] text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            <span className="tabular-nums font-medium">
                              {spotlight.donorCount}
                            </span>{' '}
                            donors
                          </span>
                          {spotlight.donorCount > 0 && (
                            <span className="tabular-nums">
                              {formatCurrency(spotlight.raisedAmount / spotlight.donorCount)} avg
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Progress ring — right side */}
                      <div className="relative shrink-0 hidden sm:flex flex-col items-center">
                        <ProgressRing
                          pct={calculateProgress(spotlight.raisedAmount, spotlight.goalAmount)}
                          size={68}
                          stroke={4.5}
                        />
                        <span className="absolute inset-0 flex items-center justify-center text-[15px] font-bold tabular-nums text-foreground">
                          {calculateProgress(spotlight.raisedAmount, spotlight.goalAmount).toFixed(
                            0
                          )}
                          %
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Hover arrow */}
                  <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
                    <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                </motion.div>
              )}

              {/* Campaign grid */}
              {gridCampaigns.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {gridCampaigns.map((c) => {
                    const pct = calculateProgress(c.raisedAmount, c.goalAmount);
                    const isOverGoal = pct >= 100;
                    const cfg = STATUS_CONFIG[c.status];
                    const typeCls = c.type
                      ? (TYPE_COLORS[c.type] ?? 'bg-muted text-muted-foreground border-border')
                      : null;

                    return (
                      <motion.div
                        key={c.id}
                        variants={itemVariants}
                        className="group relative flex items-start gap-3.5 rounded-lg border border-border/60 bg-card p-3.5 transition-all hover:border-border hover:shadow-sm cursor-pointer"
                        onClick={() => router.push(`/dashboard/campaigns/${c.id}`)}
                      >
                        {/* Ring */}
                        <div className="relative shrink-0">
                          <ProgressRing pct={pct} size={48} stroke={3.5} />
                          <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold tabular-nums text-foreground">
                            {pct.toFixed(0)}%
                          </span>
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-1.5">
                            <h3 className="text-[13px] font-semibold text-foreground leading-snug truncate">
                              {c.name}
                            </h3>
                            <div className="opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                              <CampaignCardMenu
                                campaign={c}
                                canDelete={canDelete}
                                onAction={execAction}
                              />
                            </div>
                          </div>

                          <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium',
                                cfg.badge
                              )}
                            >
                              <span className={cn('h-1 w-1 rounded-full', cfg.dot)} />
                              {cfg.label}
                            </span>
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
                          </div>

                          <div className="mt-2 flex items-baseline justify-between gap-2">
                            <span
                              className={cn(
                                'text-[14px] font-bold tabular-nums leading-none',
                                isOverGoal
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-foreground'
                              )}
                            >
                              {formatCurrency(c.raisedAmount)}
                            </span>
                            <span className="text-[11px] text-muted-foreground tabular-nums">
                              of {formatCurrency(c.goalAmount)}
                            </span>
                          </div>

                          <div className="mt-1.5 flex items-center gap-3 text-[11px] text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Users className="h-3 w-3" />
                              <span className="tabular-nums font-medium">{c.donorCount}</span>
                            </span>
                            {c.startDate && (
                              <span className="tabular-nums">{formatDate(c.startDate)}</span>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      )}

      {/* Content — templates tab */}
      {activeTab === 'templates' && (
        <motion.div variants={itemVariants} className="space-y-4">
          {templatesLoading ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="rounded-lg border border-border/60 bg-card p-4 space-y-3">
                  <div className="h-4 w-3/4 agent-shimmer rounded" />
                  <div className="h-3 w-1/2 agent-shimmer rounded" />
                  <div className="h-8 w-full agent-shimmer rounded" />
                </div>
              ))}
            </div>
          ) : templates.length === 0 ? (
            <EmptyState
              icon={FileStack}
              title="No templates yet"
              description="Save any campaign as a template to reuse its settings for future campaigns"
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {templates.map((t) => {
                const typeCls = t.type
                  ? (TYPE_COLORS[t.type] ?? 'bg-muted text-muted-foreground border-border')
                  : null;
                return (
                  <div
                    key={t.id}
                    className="group relative rounded-lg border border-border/60 bg-card p-4 transition-all hover:border-border hover:shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <FileStack className="h-4 w-4 text-muted-foreground shrink-0" />
                          <h3 className="text-[13px] font-semibold text-foreground truncate">
                            {t.templateName || t.name}
                          </h3>
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap mt-1.5">
                          {t.type && typeCls && (
                            <span
                              className={cn(
                                'inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium leading-none',
                                typeCls
                              )}
                            >
                              {t.type}
                            </span>
                          )}
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            Goal: {formatCurrency(t.goalAmount)}
                          </span>
                        </div>
                        {t.description && (
                          <p className="mt-2 text-[11px] text-muted-foreground line-clamp-2">
                            {t.description}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                      <Button
                        size="sm"
                        className="flex-1"
                        onClick={() => openCreateFromTemplate(t)}
                      >
                        <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                        Use Template
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => setDeleteTemplateId(t.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </motion.div>
      )}

      {/* Delete template confirmation */}
      <AlertDialog open={!!deleteTemplateId} onOpenChange={(v) => !v && setDeleteTemplateId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete template?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove this template. Campaigns created from it will not be
              affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDeleteTemplate}
              disabled={deleteTemplate.isPending}
            >
              {deleteTemplate.isPending ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Save as Template dialog */}
      <Dialog open={!!saveTemplateTarget} onOpenChange={(v) => !v && setSaveTemplateTarget(null)}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Save as Template</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-[13px] text-muted-foreground">
              Save this campaign's settings as a reusable template.
            </p>
            <Input
              placeholder="Template name"
              value={saveTemplateName}
              onChange={(e) => setSaveTemplateName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSaveAsTemplate()}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setSaveTemplateTarget(null)}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSaveAsTemplate}
              disabled={!saveTemplateName.trim() || saveAsTemplate.isPending}
            >
              {saveAsTemplate.isPending ? 'Saving...' : 'Save Template'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create from Template dialog */}
      <Dialog
        open={!!createFromTemplateTarget}
        onOpenChange={(v) => !v && setCreateFromTemplateTarget(null)}
      >
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Create from Template</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-[13px] text-muted-foreground">
              Create a new draft campaign using this template's settings.
            </p>
            <Input
              placeholder="Campaign name"
              value={createFromTemplateName}
              onChange={(e) => setCreateFromTemplateName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCreateFromTemplate()}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setCreateFromTemplateTarget(null)}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleCreateFromTemplate}
              disabled={!createFromTemplateName.trim() || createFromTemplate.isPending}
            >
              {createFromTemplate.isPending ? 'Creating...' : 'Create Campaign'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AddCampaignSheet
        open={sheetState.isOpen('edit-campaign')}
        onClose={() => sheetState.closeSheet('edit-campaign')}
        campaign={sheetState.getData<Campaign>('edit-campaign') ?? undefined}
      />
    </motion.div>
  );
}

/** Extracted dropdown menu for campaign cards */
function CampaignCardMenu({
  campaign: c,
  canDelete,
  onAction,
}: {
  campaign: Campaign;
  canDelete: boolean;
  onAction: (id: string, c: Campaign) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          onClick={(e) => e.stopPropagation()}
          className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
        >
          <MoreHorizontal className="h-3.5 w-3.5" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuItem onClick={() => onAction('view-details', c)}>
          <Eye className="mr-2 h-3.5 w-3.5" />
          View
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onAction('edit', c)}>
          <Pencil className="mr-2 h-3.5 w-3.5" />
          Edit
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onAction('clone', c)}>
          <Copy className="mr-2 h-3.5 w-3.5" />
          Duplicate
        </DropdownMenuItem>
        {c.status === 'draft' && (
          <DropdownMenuItem onClick={() => onAction('launch', c)}>
            <Play className="mr-2 h-3.5 w-3.5" />
            Launch
          </DropdownMenuItem>
        )}
        {c.status === 'active' && (
          <DropdownMenuItem onClick={() => onAction('pause', c)}>
            <Pause className="mr-2 h-3.5 w-3.5" />
            Pause
          </DropdownMenuItem>
        )}
        {c.status === 'paused' && (
          <DropdownMenuItem onClick={() => onAction('resume', c)}>
            <Play className="mr-2 h-3.5 w-3.5" />
            Resume
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => onAction('save-template', c)}>
          <Bookmark className="mr-2 h-3.5 w-3.5" />
          Save as Template
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => onAction('copy-link', c)}>
          <Copy className="mr-2 h-3.5 w-3.5" />
          Copy Link
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onAction('open-public', c)}>
          <ExternalLink className="mr-2 h-3.5 w-3.5" />
          Public Page
        </DropdownMenuItem>
        {canDelete && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onClick={() => onAction('delete', c)}
            >
              <Trash2 className="mr-2 h-3.5 w-3.5" />
              Delete
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
