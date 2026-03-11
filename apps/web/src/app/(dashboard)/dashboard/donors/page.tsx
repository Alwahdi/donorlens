'use client';

import { useState, useMemo, useCallback, useRef } from 'react';
import { DataTable, Button, type ColumnDef, type SavedView } from '@dl/ui/components/ui';
import { Plus, Users } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { formatCurrency, formatDate } from '@/lib/format';
import { cn } from '@dl/ui/lib/utils';
import { AddDonorSheet } from '@/components/donors/add-donor-sheet';
import { DonorProfilePanel } from '@/components/donors/donor-profile-panel';
import { LogInteractionSheet } from '@/components/donors/log-interaction-sheet';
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

const TIER_ORDER: DonorTier[] = [
  'champion',
  'major',
  'growing',
  'steady',
  'at-risk',
  'lapsed',
  'new',
];

// ---------------------------------------------------------------------------
// Preset views for donor table
// ---------------------------------------------------------------------------

const DONOR_PRESET_VIEWS: SavedView[] = [
  {
    id: 'preset-at-risk',
    name: 'At Risk',
    isPreset: true,
    state: {
      sorting: [{ id: 'risk', desc: true }],
      columnFilters: [{ id: 'tier', value: ['at-risk', 'lapsed'] }],
      globalFilter: '',
      columnVisibility: {},
      columnOrder: [],
      pagination: { pageIndex: 0, pageSize: 10 },
    },
  },
  {
    id: 'preset-top-donors',
    name: 'Top Donors',
    isPreset: true,
    state: {
      sorting: [{ id: 'totalGiven', desc: true }],
      columnFilters: [{ id: 'tier', value: ['champion', 'major'] }],
      globalFilter: '',
      columnVisibility: {},
      columnOrder: [],
      pagination: { pageIndex: 0, pageSize: 10 },
    },
  },
  {
    id: 'preset-prospects',
    name: 'Prospects',
    isPreset: true,
    state: {
      sorting: [{ id: 'engagement', desc: true }],
      columnFilters: [{ id: 'tier', value: ['new'] }],
      globalFilter: '',
      columnVisibility: {},
      columnOrder: [],
      pagination: { pageIndex: 0, pageSize: 10 },
    },
  },
  {
    id: 'preset-growing',
    name: 'Growing Donors',
    isPreset: true,
    state: {
      sorting: [{ id: 'engagement', desc: true }],
      columnFilters: [{ id: 'tier', value: ['growing', 'steady'] }],
      globalFilter: '',
      columnVisibility: {},
      columnOrder: [],
      pagination: { pageIndex: 0, pageSize: 10 },
    },
  },
  {
    id: 'preset-high-engagement',
    name: 'High Engagement',
    isPreset: true,
    state: {
      sorting: [{ id: 'engagement', desc: true }],
      columnFilters: [],
      globalFilter: '',
      columnVisibility: {},
      columnOrder: [],
      pagination: { pageIndex: 0, pageSize: 10 },
    },
  },
];

export default function DonorsPage() {
  const [globalFilter, setGlobalFilter] = useState('');
  const [peekDonor, setPeekDonor] = useState<Donor | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [activeViewId, setActiveViewId] = useState<string | null>(null);
  const [userViews, setUserViews] = useState<SavedView[]>([]);

  const { data: donors = [], isLoading } = useDonorListQuery({ limit: 100 });
  const { remove } = useDonorMutations();
  const { can } = usePermissions();
  const canCreate = can(Permission.CONTACT_CREATE);

  const rawActionDeps = useActionDeps({ mutations: { remove } });
  const { sheetState } = rawActionDeps;
  const { forRow, forBulk } = useActions(donorCapabilities);

  // Wrap openSheet so it also closes the profile panel (prevents two panels stacking)
  const actionDeps = useMemo(
    () => ({
      ...rawActionDeps,
      openSheet: (id: string, data?: unknown) => {
        setPanelOpen(false);
        sheetState.openSheet(id, data);
      },
    }),
    [rawActionDeps, sheetState]
  );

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

  const portfolio = useMemo<PortfolioAnalysis>(() => analyzeDonorPortfolio(donors), [donors]);

  const allViews = useMemo(() => [...userViews, ...DONOR_PRESET_VIEWS], [userViews]);

  const handleSelectView = useCallback((viewId: string | null) => {
    setActiveViewId(viewId);
    setGlobalFilter('');
  }, []);

  const handleSaveView = useCallback(
    (name: string) => {
      const id = `user-${Date.now()}`;
      // Snapshot the current filtered state — since we filter at page level,
      // save the active preset's filters or empty for "all"
      const activePreset = DONOR_PRESET_VIEWS.find((v) => v.id === activeViewId);
      const newView: SavedView = {
        id,
        name,
        createdAt: new Date().toISOString(),
        state: activePreset?.state ?? {
          sorting: [],
          columnFilters: [],
          globalFilter,
          columnVisibility: {},
          columnOrder: [],
          pagination: { pageIndex: 0, pageSize: 10 },
        },
      };
      setUserViews((prev) => [...prev, newView]);
      setActiveViewId(id);
    },
    [activeViewId, globalFilter]
  );

  const handleDeleteView = useCallback(
    (viewId: string) => {
      setUserViews((prev) => prev.filter((v) => v.id !== viewId));
      if (activeViewId === viewId) setActiveViewId(null);
    },
    [activeViewId]
  );

  const handleRenameView = useCallback((viewId: string, name: string) => {
    setUserViews((prev) => prev.map((v) => (v.id === viewId ? { ...v, name } : v)));
  }, []);

  // Filter donors based on active view (preset or user-created)
  const filteredDonors = useMemo(() => {
    if (!activeViewId) return donors;
    const view = allViews.find((v) => v.id === activeViewId);
    if (!view) return donors;

    let result = [...donors];

    // Apply column filters from the view
    for (const filter of view.state.columnFilters) {
      if (filter.id === 'tier' && Array.isArray(filter.value)) {
        const tiers = filter.value as string[];
        result = result.filter((d) => {
          const analysis = analysisMap.get(d.id);
          return analysis && tiers.includes(analysis.tier);
        });
      }
    }

    // Apply sorting from the view
    if (view.state.sorting.length > 0) {
      const sort = view.state.sorting[0]!;
      result.sort((a, b) => {
        let aVal: number = 0;
        let bVal: number = 0;
        if (sort.id === 'totalGiven') {
          aVal = Number(a.totalGiven ?? 0);
          bVal = Number(b.totalGiven ?? 0);
        } else if (sort.id === 'engagement') {
          aVal = analysisMap.get(a.id)?.engagementScore ?? 0;
          bVal = analysisMap.get(b.id)?.engagementScore ?? 0;
        } else if (sort.id === 'risk') {
          const riskOrder: Record<string, number> = {
            none: 0,
            low: 1,
            medium: 2,
            high: 3,
            critical: 4,
          };
          aVal = riskOrder[analysisMap.get(a.id)?.risk.level ?? 'none'] ?? 0;
          bVal = riskOrder[analysisMap.get(b.id)?.risk.level ?? 'none'] ?? 0;
        }
        return sort.desc ? bVal - aVal : aVal - bVal;
      });
    }

    return result;
  }, [activeViewId, donors, analysisMap]);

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
        const barColor =
          score >= 70 ? 'bg-emerald-500' : score >= 40 ? 'bg-amber-500' : 'bg-red-500';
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
        if (!analysis || analysis.risk.level === 'none')
          return <span className="text-[11px] text-muted-foreground">—</span>;
        return (
          <span
            className={cn('text-[11px] font-medium capitalize', RISK_COLORS[analysis.risk.level])}
          >
            {analysis.risk.level}
          </span>
        );
      },
    },
  ];

  return (
    <div className="flex -mx-5 -my-5 lg:-mx-7 h-[calc(100vh-7rem)] overflow-hidden">
      <div
        className={cn(
          'flex-1 min-w-0 px-5 py-5 lg:px-7 flex flex-col gap-5 transition-all overflow-hidden',
          panelOpen && 'pr-5 lg:pr-5'
        )}
      >
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Donors</h1>
            <p className="mt-0.5 text-[13px] text-muted-foreground">{portfolio.headline}</p>
          </div>
          {canCreate && (
            <Button
              size="sm"
              onClick={() => {
                setPanelOpen(false);
                sheetState.openSheet('add-donor');
              }}
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Add Donor
            </Button>
          )}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto">
          <DataTable
            columns={columns}
            data={filteredDonors}
            globalFilter={globalFilter}
            onGlobalFilterChange={setGlobalFilter}
            enableRowSelection
            actions={rowActions}
            bulkActions={bulkActions}
            enableContextMenu
            enableColumnManager
            enableExport
            exportFilename="donors"
            savedViews={allViews}
            activeViewId={activeViewId}
            onSelectView={handleSelectView}
            onSaveView={handleSaveView}
            onDeleteView={handleDeleteView}
            onRenameView={handleRenameView}
            pagination={{ pageIndex: 0, pageSize: 10, pageSizeOptions: [10, 20, 50] }}
            onRowClick={(d) => {
              sheetState.closeSheet('add-donor');
              sheetState.closeSheet('log-interaction');
              setPeekDonor(d);
              setPanelOpen(true);
            }}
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
        </div>
      </div>

      <DonorProfilePanel donor={peekDonor} open={panelOpen} onClose={() => setPanelOpen(false)} />

      <AddDonorSheet
        open={sheetState.isOpen('add-donor') && !sheetState.getData('add-donor')}
        onClose={() => sheetState.closeSheet('add-donor')}
      />

      <AddDonorSheet
        open={sheetState.isOpen('add-donor') && !!sheetState.getData('add-donor')}
        onClose={() => sheetState.closeSheet('add-donor')}
        donor={sheetState.getData<Donor>('add-donor') ?? undefined}
      />

      <LogInteractionSheet
        open={sheetState.isOpen('log-interaction')}
        onClose={() => sheetState.closeSheet('log-interaction')}
        contactId={sheetState.getData<{ contactId: string }>('log-interaction')?.contactId ?? ''}
        defaultType={sheetState.getData<{ type?: string }>('log-interaction')?.type as any}
      />
    </div>
  );
}
