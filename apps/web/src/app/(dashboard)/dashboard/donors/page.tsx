'use client';

import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  DataTable,
  Button,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  type ColumnDef,
} from '@dl/ui/components/ui';
import { Plus, Users, AlertTriangle, TrendingUp, Shield, Sparkles } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { formatCurrency, formatDate } from '@/lib/format';
import { containerVariants, itemVariants } from '@/lib/motion';
import { cn } from '@dl/ui/lib/utils';
import { AddDonorSheet } from '@/components/donors/add-donor-sheet';
import { DonorProfilePanel } from '@/components/donors/donor-profile-panel';
import { useDonorListQuery, useDonorMutations, type Donor } from '@dl/api';
import { usePermissions } from '@/hooks/usePermissions';
import { Permission } from '@/lib/permissions';
import { useActions, useActionDeps } from '@/lib/actions';
import { donorCapabilities } from '@/lib/actions/modules/donors';
import {
  analyzeDonor,
  analyzeDonorPortfolio,
  TIER_CONFIG,
  type DonorTier,
  type DonorAnalysis,
  type PortfolioAnalysis,
} from '@/lib/donor-nlp';

function getInitials(first?: string | null, last?: string | null, email?: string | null): string {
  if (first || last) {
    return `${(first ?? '')[0] ?? ''}${(last ?? '')[0] ?? ''}`.toUpperCase();
  }
  return (email ?? '?')[0]!.toUpperCase();
}

const AVATAR_COLORS = [
  'bg-blue-500/10 text-blue-700 dark:text-blue-400',
  'bg-violet-500/10 text-violet-700 dark:text-violet-400',
  'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  'bg-rose-500/10 text-rose-700 dark:text-rose-400',
];

function getAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]!;
}

const RISK_COLORS: Record<string, string> = {
  none: 'text-emerald-600 dark:text-emerald-400',
  low: 'text-blue-600 dark:text-blue-400',
  medium: 'text-amber-600 dark:text-amber-400',
  high: 'text-red-600 dark:text-red-400',
  critical: 'text-red-600 dark:text-red-400',
};

const TIER_ORDER: DonorTier[] = ['champion', 'major', 'growing', 'steady', 'at-risk', 'lapsed', 'new'];

export default function DonorsPage() {
  const [globalFilter, setGlobalFilter] = useState('');
  const [peekDonor, setPeekDonor] = useState<Donor | null>(null);
  const [tab, setTab] = useState('overview');

  const { data: donors = [], isLoading } = useDonorListQuery({ limit: 100 });
  const { remove } = useDonorMutations();
  const { can } = usePermissions();
  const canCreate = can(Permission.CONTACT_CREATE);

  const actionDeps = useActionDeps({ mutations: { remove } });
  const { sheetState } = actionDeps;
  const { forRow, forBulk } = useActions(donorCapabilities);

  const rowActions = useMemo(() => forRow(actionDeps), [forRow, actionDeps]);
  const bulkActions = useMemo(() => forBulk(actionDeps), [forBulk, actionDeps]);

  // NLP analysis — compute once for all donors
  const analysisMap = useMemo(() => {
    const map = new Map<string, DonorAnalysis>();
    for (const d of donors) {
      map.set(d.id, analyzeDonor(d));
    }
    return map;
  }, [donors]);

  const portfolio = useMemo<PortfolioAnalysis>(
    () => analyzeDonorPortfolio(donors),
    [donors]
  );

  const columns: ColumnDef<Donor>[] = [
    {
      id: 'name',
      accessorFn: (row) => `${row.firstName ?? ''} ${row.lastName ?? ''}`.trim(),
      header: 'Name',
      cell: ({ row }) => {
        const d = row.original;
        const fullName =
          `${d.firstName ?? ''} ${d.lastName ?? ''}`.trim() || (d.email ?? 'Unknown');
        const initials = getInitials(d.firstName, d.lastName, d.email);
        const colorCls = getAvatarColor(fullName);
        return (
          <div className="flex items-center gap-3 py-0.5">
            <div
              className={cn(
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
                colorCls
              )}
            >
              {initials}
            </div>
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-[13px] font-semibold text-foreground">{fullName}</span>
              {d.email && (
                <span className="truncate text-[11px] text-muted-foreground">{d.email}</span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      id: 'tier',
      accessorFn: (row) => analysisMap.get(row.id)?.tier ?? 'new',
      header: 'Tier',
      meta: {
        type: 'enum' as const,
        filterOptions: TIER_ORDER.map((t) => ({
          label: TIER_CONFIG[t].label,
          value: t,
        })),
      },
      cell: ({ row }) => {
        const analysis = analysisMap.get(row.original.id);
        if (!analysis) return null;
        const cfg = TIER_CONFIG[analysis.tier];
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
      accessorKey: 'totalGiven',
      header: 'Total Given',
      meta: { type: 'currency' as const },
      cell: ({ row }) => {
        const { totalGiven, totalGifts } = row.original;
        return (
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-semibold tabular-nums text-foreground">
              {formatCurrency(Number(totalGiven ?? 0))}
            </span>
            {(totalGifts ?? 0) > 0 && (
              <span className="text-[11px] text-muted-foreground">
                ({totalGifts} {totalGifts === 1 ? 'gift' : 'gifts'})
              </span>
            )}
          </div>
        );
      },
    },
    {
      id: 'engagement',
      accessorFn: (row) => analysisMap.get(row.id)?.engagementScore ?? 0,
      header: 'Engagement',
      cell: ({ row }) => {
        const analysis = analysisMap.get(row.original.id);
        if (!analysis) return null;
        const score = analysis.engagementScore;
        const barColor = score >= 70 ? 'bg-emerald-500' : score >= 40 ? 'bg-amber-500' : 'bg-red-500';
        return (
          <div className="flex items-center gap-2 min-w-[100px]">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
              <div
                className={cn('h-full rounded-full transition-all', barColor)}
                style={{ width: `${score}%` }}
              />
            </div>
            <span className="text-[11px] tabular-nums text-muted-foreground w-6 text-right">
              {score}
            </span>
          </div>
        );
      },
    },
    {
      accessorKey: 'lastGiftDate',
      header: 'Last Gift',
      meta: { type: 'date' as const },
      cell: ({ row }) => (
        <span className="text-[12px] tabular-nums text-foreground">
          {row.original.lastGiftDate ? formatDate(row.original.lastGiftDate) : '—'}
        </span>
      ),
    },
    {
      id: 'risk',
      accessorFn: (row) => analysisMap.get(row.id)?.risk.level ?? 'none',
      header: 'Risk',
      cell: ({ row }) => {
        const analysis = analysisMap.get(row.original.id);
        if (!analysis || analysis.risk.level === 'none') return <span className="text-[11px] text-muted-foreground">—</span>;
        return (
          <span className={cn('text-[11px] font-medium capitalize', RISK_COLORS[analysis.risk.level])}>
            {analysis.risk.level}
          </span>
        );
      },
    },
  ];

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* NLP-narrated header */}
      <motion.div variants={itemVariants} className="flex items-start justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Donors</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {portfolio.headline}
          </p>
        </div>
        {canCreate && (
          <Button size="sm" onClick={() => sheetState.openSheet('add-donor')}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Add Donor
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
            <TabsTrigger value="donors" variant="underline">
              All Donors
            </TabsTrigger>
          </TabsList>

          {/* Overview — Intelligence Dashboard */}
          <TabsContent value="overview" className="space-y-5">
            {/* Health + Signals row */}
            <div className="grid gap-3 sm:grid-cols-3">
              {/* Health Score */}
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="rounded-lg border border-border/70 bg-card p-4"
              >
                <div className="flex items-center gap-2 mb-3">
                  <Shield className="h-3.5 w-3.5 text-emerald-500" />
                  <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-muted-foreground">
                    Portfolio Health
                  </p>
                </div>
                <div className="flex items-end gap-2">
                  <span className="text-[28px] font-semibold tabular-nums leading-none text-foreground">
                    {portfolio.healthScore}
                  </span>
                  <span className="mb-0.5 text-[12px] text-muted-foreground">/100</span>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
                  <motion.div
                    className={cn(
                      'h-full rounded-full',
                      portfolio.healthScore >= 70 ? 'bg-emerald-500' : portfolio.healthScore >= 40 ? 'bg-amber-500' : 'bg-red-500'
                    )}
                    initial={{ width: 0 }}
                    animate={{ width: `${portfolio.healthScore}%` }}
                    transition={{ duration: 0.6, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  />
                </div>
              </motion.div>

              {/* Key Signals */}
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
                className="rounded-lg border border-border/70 bg-card p-4"
              >
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="h-3.5 w-3.5 text-violet-500" />
                  <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-muted-foreground">
                    Signals
                  </p>
                </div>
                <div className="space-y-2">
                  {portfolio.signals.length > 0 ? portfolio.signals.map((signal, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-violet-500" />
                      <span className="text-[12px] text-foreground leading-tight">{signal}</span>
                    </div>
                  )) : (
                    <span className="text-[12px] text-muted-foreground">No signals yet</span>
                  )}
                </div>
              </motion.div>

              {/* Quick Stats */}
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
                className="rounded-lg border border-border/70 bg-card p-4"
              >
                <div className="flex items-center gap-2 mb-3">
                  <TrendingUp className="h-3.5 w-3.5 text-sky-500" />
                  <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-muted-foreground">
                    Quick Stats
                  </p>
                </div>
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] text-muted-foreground">Total donors</span>
                    <span className="text-[13px] font-semibold tabular-nums text-foreground">{donors.length}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] text-muted-foreground">At risk</span>
                    <span className={cn('text-[13px] font-semibold tabular-nums', portfolio.atRiskCount > 0 ? 'text-red-600 dark:text-red-400' : 'text-foreground')}>
                      {portfolio.atRiskCount}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] text-muted-foreground">Upgrade ready</span>
                    <span className={cn('text-[13px] font-semibold tabular-nums', portfolio.upgradeReadyCount > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-foreground')}>
                      {portfolio.upgradeReadyCount}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] text-muted-foreground">Lifetime giving</span>
                    <span className="text-[13px] font-semibold tabular-nums text-foreground">
                      {formatCurrency(donors.reduce((s, d) => s + Number(d.totalGiven ?? 0), 0))}
                    </span>
                  </div>
                </div>
              </motion.div>
            </div>

            {/* Tier Distribution + Spotlight */}
            <div className="grid gap-3 sm:grid-cols-2">
              {/* Tier Distribution */}
              <div className="rounded-lg border border-border/60 bg-card p-4">
                <p className="mb-3 text-[12px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                  Tier Distribution
                </p>
                <div className="space-y-3">
                  {TIER_ORDER.map((tier) => {
                    const count = portfolio.tierDistribution[tier] ?? 0;
                    const pct = donors.length > 0 ? (count / donors.length) * 100 : 0;
                    const cfg = TIER_CONFIG[tier];
                    return (
                      <div key={tier} className="space-y-1.5">
                        <div className="flex items-center justify-between text-[12px]">
                          <span className="flex items-center gap-1.5 font-medium text-foreground">
                            <span className={cn('h-2 w-2 rounded-full', cfg.dot)} />
                            {cfg.label}
                          </span>
                          <span className="tabular-nums text-muted-foreground">
                            {count} <span className="text-[11px]">({pct.toFixed(0)}%)</span>
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className={cn('h-full rounded-full transition-all', cfg.dot)}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Attention Spotlight */}
              <div className="rounded-lg border border-border/60 bg-card p-4">
                <div className="flex items-center gap-2 mb-3">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                  <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                    Needs Attention
                  </p>
                </div>
                <div className="space-y-2.5">
                  {(() => {
                    const atRiskDonors = donors
                      .map((d) => ({ donor: d, analysis: analysisMap.get(d.id)! }))
                      .filter((x) => x.analysis && (x.analysis.tier === 'at-risk' || x.analysis.tier === 'lapsed'))
                      .sort((a, b) => b.analysis.risk.score - a.analysis.risk.score)
                      .slice(0, 4);

                    if (atRiskDonors.length === 0) {
                      return (
                        <div className="flex flex-col items-center justify-center py-6 text-center">
                          <Shield className="h-8 w-8 text-emerald-500/40 mb-2" />
                          <p className="text-[12px] text-muted-foreground">No donors need immediate attention</p>
                        </div>
                      );
                    }

                    return atRiskDonors.map(({ donor, analysis }) => {
                      const name = `${donor.firstName ?? ''} ${donor.lastName ?? ''}`.trim() || (donor.email ?? 'Unknown');
                      return (
                        <button
                          key={donor.id}
                          onClick={() => setPeekDonor(donor)}
                          className="flex w-full items-center gap-3 rounded-md bg-muted/50 px-3 py-2.5 text-left transition-colors hover:bg-muted"
                        >
                          <div
                            className={cn(
                              'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold',
                              getAvatarColor(name)
                            )}
                          >
                            {getInitials(donor.firstName, donor.lastName, donor.email)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="truncate text-[12px] font-medium text-foreground">{name}</p>
                            <p className="truncate text-[11px] text-muted-foreground">{analysis.risk.signals[0] ?? analysis.subtitle}</p>
                          </div>
                          <span
                            className={cn(
                              'inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium',
                              TIER_CONFIG[analysis.tier].badge
                            )}
                          >
                            {TIER_CONFIG[analysis.tier].label}
                          </span>
                        </button>
                      );
                    });
                  })()}
                </div>
              </div>
            </div>
          </TabsContent>

          {/* All Donors */}
          <TabsContent value="donors">
            <DataTable
              columns={columns}
              data={donors}
              globalFilter={globalFilter}
              onGlobalFilterChange={setGlobalFilter}
              enableRowSelection
              actions={rowActions}
              bulkActions={bulkActions}
              enableContextMenu
              pagination={{ pageIndex: 0, pageSize: 10, pageSizeOptions: [10, 20, 50] }}
              onRowClick={(d) => setPeekDonor(d)}
              loading={isLoading}
              emptyState={
                <EmptyState
                  icon={Users}
                  title="No donors yet"
                  description="Add your first donor to get started"
                  action={
                    <Button size="sm" onClick={() => sheetState.openSheet('add-donor')}>
                      <Plus className="mr-1.5 h-3.5 w-3.5" />
                      Add Donor
                    </Button>
                  }
                />
              }
              density="normal"
            />
          </TabsContent>
        </Tabs>
      </motion.div>

      <AddDonorSheet
        open={sheetState.isOpen('add-donor') && !sheetState.getData('add-donor')}
        onClose={() => sheetState.closeSheet('add-donor')}
      />

      <AddDonorSheet
        open={sheetState.isOpen('add-donor') && !!sheetState.getData('add-donor')}
        onClose={() => sheetState.closeSheet('add-donor')}
        donor={sheetState.getData<Donor>('add-donor') ?? undefined}
      />

      <DonorProfilePanel
        donorId={peekDonor?.id ?? null}
        open={!!peekDonor}
        onClose={() => setPeekDonor(null)}
      />
    </motion.div>
  );
}
