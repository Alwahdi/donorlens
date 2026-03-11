'use client';

import { useState, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Button,
  DataTable,
  type ColumnDef,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@dl/ui/components/ui';
import { Checkbox } from '@dl/ui/components/ui/checkbox';
import {
  Plus,
  Sparkles,
  Users,
  RefreshCw,
  Clock,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  MoreHorizontal,
  Eye,
  Pencil,
  Copy,
  Send,
  Download,
  Bookmark,
  Trash2,
  Search,
  X,
  LayoutGrid,
  List,
} from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import { containerVariants, itemVariants } from '@/lib/motion';
import { EmptyState } from '@/components/ui/empty-state';
import {
  useSegmentListQuery,
  useSegmentMutations,
  segmentApi,
  type Segment,
  type RuleGroup,
} from '@dl/api';
import { CreateSegmentSheet } from '@/components/segments/CreateSegmentSheet';
import { SaveSegmentTemplateSheet } from '@/components/segments/SaveSegmentTemplateSheet';
import { formatRelativeDate, formatDate } from '@/lib/format';
import { useActionDeps } from '@/lib/actions/use-action-deps';
import { toast } from 'sonner';

const PAGE_SIZE = 12;

const SOURCE_LABEL: Record<string, { label: string; color: string }> = {
  manual: {
    label: 'Manual',
    color: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
  },
  ai: {
    label: 'AI',
    color: 'bg-violet-500/10 text-violet-700 dark:text-violet-400 border-violet-500/20',
  },
  automation: {
    label: 'Auto',
    color: 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20',
  },
};

type ViewMode = 'grid' | 'table';

export default function SegmentsPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const { data: segments, isLoading, isError, refetch } = useSegmentListQuery();
  const { refresh, remove } = useSegmentMutations();
  const { sheetState } = useActionDeps();

  const [templateInitial, setTemplateInitial] = useState<{
    name: string;
    description: string | null;
    rules: RuleGroup;
  } | null>(null);

  const [saveTemplateSegment, setSaveTemplateSegment] = useState<Segment | null>(null);
  const [editSegment, setEditSegment] = useState<Segment | null>(null);

  const filtered = useMemo(() => {
    if (!segments) return [];
    if (!search.trim()) return segments;
    const q = search.toLowerCase();
    return segments.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.description?.toLowerCase().includes(q) ||
        s.source?.toLowerCase().includes(q)
    );
  }, [segments, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginatedSegments = useMemo(
    () => filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filtered, page]
  );

  const handleSearch = useCallback((value: string) => {
    setSearch(value);
    setPage(1);
  }, []);

  const handleSheetClose = useCallback(() => {
    setTemplateInitial(null);
    sheetState.closeSheet('create-segment');
  }, [sheetState]);

  const toggleSelect = useCallback((id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleAll = useCallback(() => {
    if (selected.size === paginatedSegments.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(paginatedSegments.map((s) => s.id)));
    }
  }, [paginatedSegments, selected.size]);

  const clearSelection = useCallback(() => setSelected(new Set()), []);

  const selectedSegments = useMemo(
    () => (segments ?? []).filter((s) => selected.has(s.id)),
    [segments, selected]
  );

  const handleSegmentAction = useCallback(
    (segment: Segment, action: string) => {
      switch (action) {
        case 'view':
          router.push(`/dashboard/segments/${segment.id}`);
          break;
        case 'edit':
          setEditSegment(segment);
          break;
        case 'refresh':
          refresh.mutate(segment.id, {
            onSuccess: () => {
              toast.success('Segment refreshed');
              refetch();
            },
          });
          break;
        case 'duplicate':
          setTemplateInitial({
            name: `${segment.name} (Copy)`,
            description: segment.description,
            rules: segment.rules,
          });
          sheetState.openSheet('create-segment');
          break;
        case 'send-email':
          router.push(
            `/dashboard/communications/new?segmentId=${segment.id}&segmentName=${encodeURIComponent(segment.name)}`
          );
          break;
        case 'export':
          (async () => {
            try {
              toast.info('Exporting contacts...');
              const contacts = await segmentApi.getContacts(segment.id, { limit: 10000 });
              if (!contacts.length) {
                toast.error('No contacts to export');
                return;
              }
              const headers = ['Name', 'Email', 'Status', 'Total Given', 'Total Gifts'];
              const rows = contacts.map((c: any) =>
                [
                  `"${((c.firstName ?? '') + ' ' + (c.lastName ?? '')).trim()}"`,
                  c.email ?? '',
                  c.donorStatus ?? '',
                  c.totalGiven ?? 0,
                  c.totalGifts ?? 0,
                ].join(',')
              );
              const csv = [headers.join(','), ...rows].join('\n');
              const blob = new Blob([csv], { type: 'text/csv' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `${segment.name.replace(/\s+/g, '-').toLowerCase()}-contacts-${new Date().toISOString().split('T')[0]}.csv`;
              a.click();
              URL.revokeObjectURL(url);
              toast.success(`Exported ${contacts.length} contacts`);
            } catch {
              toast.error('Failed to export contacts');
            }
          })();
          break;
        case 'save-template':
          setSaveTemplateSegment(segment);
          break;
        case 'delete':
          remove.mutate(segment.id, {
            onSuccess: () => {
              toast.success(`${segment.name} deleted`);
              refetch();
            },
          });
          break;
      }
    },
    [router, sheetState, refresh, remove, refetch]
  );

  // Bulk actions
  const handleBulkRefresh = useCallback(async () => {
    const dynamic = selectedSegments.filter((s) => s.isDynamic);
    if (dynamic.length === 0) {
      toast.error('No dynamic segments selected');
      return;
    }
    for (const s of dynamic) {
      await refresh.mutateAsync(s.id);
    }
    toast.success(`Refreshed ${dynamic.length} segments`);
    clearSelection();
    refetch();
  }, [selectedSegments, refresh, clearSelection, refetch]);

  const handleBulkDelete = useCallback(async () => {
    for (const s of selectedSegments) {
      await remove.mutateAsync(s.id);
    }
    toast.success(`Deleted ${selectedSegments.length} segments`);
    clearSelection();
    refetch();
  }, [selectedSegments, remove, clearSelection, refetch]);

  const handleBulkExport = useCallback(() => {
    const headers = ['Name', 'Description', 'Source', 'Dynamic', 'Contact Count', 'Last Computed'];
    const rows = selectedSegments.map((s) =>
      [
        `"${s.name}"`,
        `"${s.description ?? ''}"`,
        s.source,
        s.isDynamic ? 'Yes' : 'No',
        s.contactCount ?? 0,
        s.lastComputedAt ?? '',
      ].join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `segments-export-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${selectedSegments.length} segments`);
    clearSelection();
  }, [selectedSegments, clearSelection]);

  const isAllSelected = paginatedSegments.length > 0 && selected.size === paginatedSegments.length;
  const isSomeSelected = selected.size > 0;

  // ── Table columns ──
  const tableColumns: ColumnDef<Segment>[] = useMemo(
    () => [
      {
        id: 'name',
        accessorKey: 'name',
        header: 'Name',
        cell: ({ row }) => {
          const s = row.original;
          return (
            <div className="flex flex-col min-w-0">
              <span className="text-[13px] font-semibold text-foreground truncate">{s.name}</span>
              {s.description && (
                <span className="text-[11px] text-muted-foreground truncate max-w-[300px]">
                  {s.description}
                </span>
              )}
            </div>
          );
        },
      },
      {
        id: 'source',
        accessorKey: 'source',
        header: 'Source',
        meta: {
          type: 'enum' as const,
          filterOptions: [
            { label: 'Manual', value: 'manual' },
            { label: 'AI', value: 'ai' },
            { label: 'Auto', value: 'automation' },
          ],
        },
        cell: ({ row }) => {
          const src = SOURCE_LABEL[row.original.source] ?? SOURCE_LABEL.manual;
          return (
            <span
              className={cn(
                'inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium',
                src.color
              )}
            >
              {src.label}
            </span>
          );
        },
      },
      {
        id: 'contactCount',
        accessorKey: 'contactCount',
        header: 'Contacts',
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5 text-[12px] text-foreground">
            <Users className="h-3 w-3 text-muted-foreground" />
            {(row.original.contactCount ?? 0).toLocaleString()}
          </div>
        ),
      },
      {
        id: 'type',
        accessorFn: (row) => (row.isDynamic ? 'Dynamic' : 'Static'),
        header: 'Type',
        cell: ({ row }) =>
          row.original.isDynamic ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 dark:text-blue-400">
              <RefreshCw className="h-3 w-3" />
              Dynamic
            </span>
          ) : (
            <span className="text-[11px] text-muted-foreground">Static</span>
          ),
      },
      {
        id: 'lastComputed',
        accessorKey: 'lastComputedAt',
        header: 'Last Computed',
        cell: ({ row }) =>
          row.original.lastComputedAt ? (
            <span className="text-[12px] tabular-nums text-foreground">
              {formatRelativeDate(row.original.lastComputedAt)}
            </span>
          ) : (
            <span className="text-[11px] text-muted-foreground">—</span>
          ),
      },
      {
        id: 'createdAt',
        accessorKey: 'createdAt',
        header: 'Created',
        cell: ({ row }) => (
          <span className="text-[12px] tabular-nums text-foreground">
            {formatDate(row.original.createdAt)}
          </span>
        ),
      },
    ],
    []
  );

  const tableRowActions = useMemo(
    () => [
      {
        id: 'view',
        label: 'View Details',
        icon: Eye,
        onAction: (s: Segment) => handleSegmentAction(s, 'view'),
      },
      {
        id: 'edit',
        label: 'Edit Rules',
        icon: Pencil,
        onAction: (s: Segment) => handleSegmentAction(s, 'edit'),
      },
      {
        id: 'refresh',
        label: 'Refresh Members',
        icon: RefreshCw,
        isAvailable: (s: Segment) => s.isDynamic,
        onAction: (s: Segment) => handleSegmentAction(s, 'refresh'),
      },
      {
        id: 'send-email',
        label: 'Send Email Campaign',
        icon: Send,
        isAvailable: (s: Segment) => (s.contactCount ?? 0) > 0,
        onAction: (s: Segment) => handleSegmentAction(s, 'send-email'),
      },
      {
        id: 'duplicate',
        label: 'Duplicate',
        icon: Copy,
        onAction: (s: Segment) => handleSegmentAction(s, 'duplicate'),
      },
      {
        id: 'save-template',
        label: 'Save as Template',
        icon: Bookmark,
        onAction: (s: Segment) => handleSegmentAction(s, 'save-template'),
      },
      {
        id: 'export',
        label: 'Export Contacts',
        icon: Download,
        isAvailable: (s: Segment) => (s.contactCount ?? 0) > 0,
        onAction: (s: Segment) => handleSegmentAction(s, 'export'),
      },
      {
        id: 'delete',
        label: 'Delete',
        icon: Trash2,
        variant: 'destructive' as const,
        onAction: (s: Segment) => handleSegmentAction(s, 'delete'),
      },
    ],
    [handleSegmentAction]
  );

  const hasSegments = segments && segments.length > 0;

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="flex items-center justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
            Smart Segments
          </h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">Rule-based donor segmentation</p>
        </div>
        <div className="flex items-center gap-2">
          {hasSegments && (
            <div className="flex items-center rounded-lg border border-border/60 p-0.5">
              <button
                onClick={() => setViewMode('table')}
                className={cn(
                  'flex h-7 w-7 items-center justify-center rounded-md transition-colors',
                  viewMode === 'table'
                    ? 'bg-muted text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <List className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setViewMode('grid')}
                className={cn(
                  'flex h-7 w-7 items-center justify-center rounded-md transition-colors',
                  viewMode === 'grid'
                    ? 'bg-muted text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          <Button
            size="sm"
            className="text-[13px]"
            onClick={() => sheetState.openSheet('create-segment')}
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            New Segment
          </Button>
        </div>
      </motion.div>

      {/* Content */}
      {isLoading ? (
        <motion.div variants={itemVariants} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-[140px] agent-shimmer rounded-xl border border-border/60" />
          ))}
        </motion.div>
      ) : isError ? (
        <motion.div variants={itemVariants}>
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <AlertTriangle className="h-8 w-8 text-destructive" />
            <p className="text-[13px] text-muted-foreground">Failed to load segments</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        </motion.div>
      ) : !hasSegments ? (
        <motion.div variants={itemVariants}>
          <EmptyState
            icon={Sparkles}
            title="No segments yet"
            description="Create your first segment to group and target contacts based on rules."
            action={
              <Button
                size="sm"
                className="text-[13px]"
                onClick={() => sheetState.openSheet('create-segment')}
              >
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Create Segment
              </Button>
            }
          />
        </motion.div>
      ) : viewMode === 'table' ? (
        <motion.div variants={itemVariants}>
          <DataTable
            columns={tableColumns}
            data={filtered}
            globalFilter={search}
            onGlobalFilterChange={handleSearch}
            onRowClick={(s) => router.push(`/dashboard/segments/${s.id}`)}
            enableRowSelection
            actions={tableRowActions}
            enableContextMenu
            pagination={{ pageIndex: 0, pageSize: 10, pageSizeOptions: [10, 20, 50] }}
            loading={isLoading}
            emptyState={
              <div className="flex flex-col items-center justify-center py-12 gap-2">
                <Search className="h-8 w-8 text-muted-foreground/40" />
                <p className="text-[13px] text-muted-foreground">
                  No segments matching &ldquo;{search}&rdquo;
                </p>
              </div>
            }
            density="normal"
          />
        </motion.div>
      ) : (
        <>
          {/* Grid view search bar */}
          <motion.div variants={itemVariants} className="flex justify-center">
            <div className="relative w-full max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={search}
                onChange={(e) => handleSearch(e.target.value)}
                placeholder="Search segments..."
                className={cn(
                  'w-full rounded-lg border border-border/60 bg-card py-2 pl-9 pr-9 text-[13px] text-foreground placeholder:text-muted-foreground/60',
                  'focus:outline-none focus:ring-2 focus:ring-ring/20 focus:border-ring transition-all'
                )}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => handleSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </motion.div>

          {/* Bulk action bar */}
          <AnimatePresence>
            {isSomeSelected && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.15 }}
                className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-2.5"
              >
                <div className="flex items-center gap-3">
                  <span className="text-[13px] font-medium text-foreground">
                    {selected.size} selected
                  </span>
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="text-[12px] text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Clear
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-[12px] h-7"
                    onClick={handleBulkRefresh}
                    disabled={refresh.isPending}
                  >
                    <RefreshCw className="mr-1.5 h-3 w-3" />
                    Refresh
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-[12px] h-7"
                    onClick={handleBulkExport}
                  >
                    <Download className="mr-1.5 h-3 w-3" />
                    Export
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-[12px] h-7 text-destructive hover:text-destructive"
                    onClick={handleBulkDelete}
                    disabled={remove.isPending}
                  >
                    <Trash2 className="mr-1.5 h-3 w-3" />
                    Delete
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {filtered.length === 0 ? (
            <motion.div variants={itemVariants}>
              <div className="flex flex-col items-center justify-center py-16 gap-2">
                <Search className="h-8 w-8 text-muted-foreground/40" />
                <p className="text-[13px] text-muted-foreground">
                  No segments matching &ldquo;{search}&rdquo;
                </p>
                <button
                  type="button"
                  onClick={() => handleSearch('')}
                  className="text-[12px] text-primary hover:underline"
                >
                  Clear search
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div variants={itemVariants}>
              <div className="mb-3 flex items-center gap-2">
                <Checkbox
                  checked={isAllSelected}
                  onCheckedChange={toggleAll}
                  className="h-3.5 w-3.5"
                />
                <span className="text-[12px] text-muted-foreground">
                  {isAllSelected ? 'Deselect all' : 'Select all'} ({filtered.length} segments)
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {paginatedSegments.map((segment) => {
                  const src = SOURCE_LABEL[segment.source] ?? SOURCE_LABEL.manual;
                  const isSelected = selected.has(segment.id);
                  return (
                    <div
                      key={segment.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => router.push(`/dashboard/segments/${segment.id}`)}
                      onKeyDown={(e) =>
                        e.key === 'Enter' && router.push(`/dashboard/segments/${segment.id}`)
                      }
                      className={cn(
                        'group relative flex flex-col rounded-xl border bg-card p-4 text-left transition-all cursor-pointer',
                        isSelected
                          ? 'border-primary/40 ring-1 ring-primary/20'
                          : 'border-border/60 hover:border-border hover:shadow-sm'
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div onClick={(e) => toggleSelect(segment.id, e)}>
                            <Checkbox
                              checked={isSelected}
                              className="h-3.5 w-3.5 shrink-0"
                              tabIndex={-1}
                            />
                          </div>
                          <h3 className="text-[14px] font-semibold text-foreground line-clamp-1 min-w-0">
                            {segment.name}
                          </h3>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={cn(
                              'inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium',
                              src.color
                            )}
                          >
                            {src.label}
                          </span>
                          <SegmentCardMenu
                            segment={segment}
                            onAction={(action) => handleSegmentAction(segment, action)}
                          />
                        </div>
                      </div>

                      {segment.description && (
                        <p className="mt-1 ml-6 text-[12px] leading-relaxed text-muted-foreground line-clamp-2">
                          {segment.description}
                        </p>
                      )}

                      <div className="mt-auto pt-3 ml-6 flex items-center gap-3 text-[12px] text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Users className="h-3 w-3" />
                          {(segment.contactCount ?? 0).toLocaleString()}
                        </span>
                        {segment.lastComputedAt && (
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {formatRelativeDate(segment.lastComputedAt)}
                          </span>
                        )}
                        {segment.isDynamic && (
                          <span className="flex items-center gap-1">
                            <RefreshCw className="h-3 w-3" />
                            Dynamic
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {totalPages > 1 && (
                <div className="mt-4 flex items-center justify-between border-t border-border/40 pt-4">
                  <p className="text-[12px] text-muted-foreground">
                    Showing {(page - 1) * PAGE_SIZE + 1}–
                    {Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}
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
            </motion.div>
          )}
        </>
      )}

      <CreateSegmentSheet
        open={sheetState.isOpen('create-segment')}
        onClose={handleSheetClose}
        onSuccess={() => refetch()}
        initialValues={templateInitial}
      />

      <CreateSegmentSheet
        open={!!editSegment}
        onClose={() => setEditSegment(null)}
        onSuccess={() => refetch()}
        editSegment={
          editSegment
            ? {
                id: editSegment.id,
                name: editSegment.name,
                description: editSegment.description,
                rules: editSegment.rules,
              }
            : null
        }
      />

      <SaveSegmentTemplateSheet
        segment={saveTemplateSegment}
        open={!!saveTemplateSegment}
        onClose={() => setSaveTemplateSegment(null)}
      />
    </motion.div>
  );
}

function SegmentCardMenu({
  segment,
  onAction,
}: {
  segment: Segment;
  onAction: (action: string) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          onClick={(e) => e.stopPropagation()}
          className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground opacity-0 group-hover:opacity-100 hover:text-foreground hover:bg-muted transition-all"
        >
          <MoreHorizontal className="h-3.5 w-3.5" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuItem onClick={() => onAction('view')}>
          <Eye className="mr-2 h-3.5 w-3.5" />
          View Details
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onAction('edit')}>
          <Pencil className="mr-2 h-3.5 w-3.5" />
          Edit Rules
        </DropdownMenuItem>
        {segment.isDynamic && (
          <DropdownMenuItem onClick={() => onAction('refresh')}>
            <RefreshCw className="mr-2 h-3.5 w-3.5" />
            Refresh Members
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        {(segment.contactCount ?? 0) > 0 && (
          <DropdownMenuItem onClick={() => onAction('send-email')}>
            <Send className="mr-2 h-3.5 w-3.5" />
            Send Email Campaign
          </DropdownMenuItem>
        )}
        {(segment.contactCount ?? 0) > 0 && (
          <DropdownMenuItem onClick={() => onAction('export')}>
            <Download className="mr-2 h-3.5 w-3.5" />
            Export Contacts
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => onAction('duplicate')}>
          <Copy className="mr-2 h-3.5 w-3.5" />
          Duplicate
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onAction('save-template')}>
          <Bookmark className="mr-2 h-3.5 w-3.5" />
          Save as Template
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="text-destructive focus:text-destructive"
          onClick={() => onAction('delete')}
        >
          <Trash2 className="mr-2 h-3.5 w-3.5" />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
