'use client';

import { useState, useMemo, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Button, Input } from '@dl/ui/components/ui';
import { DatePicker } from '@dl/ui/components/ui/date-picker';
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import {
  Plus,
  Mail,
  Send,
  Eye,
  Trash2,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Users,
  MousePointerClick,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  Copy,
  Calendar,
  Inbox,
  FileText,
  BarChart3,
  ShieldBan,
  Filter,
  LayoutGrid,
  List,
  MoreHorizontal,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@dl/ui/components/ui/dropdown-menu';
import { CommunicationsNav } from '@/components/communications/CommunicationsNav';
import { toast } from 'sonner';
import { cn } from '@dl/ui/lib/utils';
import { containerVariants, itemVariants } from '@/lib/motion';
import { useEmailCampaignListQuery, useCommunicationMutations, useSegmentListQuery } from '@dl/api';
import type { EmailCampaign, EmailCampaignStatus } from '@dl/api';
import { formatDate } from '@/lib/format';

const PAGE_SIZE = 12;

const STATUS_CONFIG: Record<
  EmailCampaignStatus,
  { label: string; dot: string; badge: string; icon: React.ElementType }
> = {
  draft: {
    label: 'Draft',
    dot: 'bg-slate-400',
    badge: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
    icon: Clock,
  },
  scheduled: {
    label: 'Scheduled',
    dot: 'bg-amber-500',
    badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
    icon: Clock,
  },
  sending: {
    label: 'Sending',
    dot: 'bg-blue-500',
    badge: 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20',
    icon: Send,
  },
  sent: {
    label: 'Sent',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
    icon: CheckCircle2,
  },
  failed: {
    label: 'Failed',
    dot: 'bg-red-500',
    badge: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20',
    icon: XCircle,
  },
  canceled: {
    label: 'Canceled',
    dot: 'bg-slate-400',
    badge: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
    icon: AlertTriangle,
  },
};

const STATUS_TABS: { value: EmailCampaignStatus | undefined; label: string }[] = [
  { value: undefined, label: 'All' },
  { value: 'draft', label: 'Drafts' },
  { value: 'sent', label: 'Sent' },
  { value: 'sending', label: 'Sending' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'failed', label: 'Failed' },
];

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

function computeRate(count: number, total: number): string {
  if (!total || total <= 0) return '0%';
  return `${Math.round((count / total) * 100)}%`;
}

function SkeletonCard() {
  return (
    <div className="rounded-lg border border-border/60 bg-card p-5 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 space-y-2">
          <div className="h-4 w-3/4 rounded agent-shimmer" />
          <div className="h-3 w-1/2 rounded agent-shimmer" />
        </div>
        <div className="h-5 w-16 rounded-md agent-shimmer" />
      </div>
      <div className="flex gap-4">
        <div className="h-3 w-16 rounded agent-shimmer" />
        <div className="h-3 w-16 rounded agent-shimmer" />
      </div>
      <div className="flex items-center justify-between pt-1">
        <div className="h-3 w-24 rounded agent-shimmer" />
        <div className="h-3 w-20 rounded agent-shimmer" />
      </div>
      <div className="flex gap-2 pt-1 border-t border-border/30">
        <div className="h-7 w-16 rounded agent-shimmer" />
        <div className="h-7 w-16 rounded agent-shimmer" />
      </div>
    </div>
  );
}

function CampaignCard({
  campaign,
  segmentName,
  onView,
  onClone,
  onDelete,
  onSend,
  isCloning,
}: {
  campaign: EmailCampaign;
  segmentName?: string;
  onView: () => void;
  onClone: () => void;
  onDelete: () => void;
  onSend: () => void;
  isCloning: boolean;
}) {
  const cfg = STATUS_CONFIG[campaign.status] ?? STATUS_CONFIG.draft;
  const openRate = computeRate(campaign.openCount, campaign.sentCount);
  const clickRate = computeRate(campaign.clickCount, campaign.sentCount);

  return (
    <motion.div
      variants={itemVariants}
      className="group flex flex-col rounded-lg border border-border/60 bg-card transition-colors hover:border-border hover:shadow-sm"
    >
      <div
        role="button"
        tabIndex={0}
        className="flex-1 cursor-pointer p-5 space-y-3"
        onClick={onView}
        onKeyDown={(e) => e.key === 'Enter' && onView()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="text-[14px] font-semibold text-foreground truncate">{campaign.name}</h3>
            <p className="mt-0.5 text-[12px] text-muted-foreground truncate">{campaign.subject}</p>
          </div>
          <span
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium',
              cfg.badge
            )}
          >
            <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} />
            {cfg.label}
          </span>
        </div>

        {segmentName && (
          <span className="inline-flex items-center rounded-md bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
            <Users className="mr-1 h-3 w-3" />
            {segmentName}
          </span>
        )}

        <div className="flex items-center gap-4 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1" title="Open rate">
            <Eye className="h-3 w-3" />
            {openRate} opened
          </span>
          <span className="flex items-center gap-1" title="Click rate">
            <MousePointerClick className="h-3 w-3" />
            {clickRate} clicked
          </span>
          <span className="flex items-center gap-1" title="Recipients">
            <Users className="h-3 w-3" />
            {campaign.sentCount} sent
          </span>
        </div>

        <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <Calendar className="h-3 w-3" />
            Created {formatDate(campaign.createdAt)}
          </span>
          {campaign.sentAt && (
            <span className="flex items-center gap-1">
              <Send className="h-3 w-3" />
              Sent {formatDate(campaign.sentAt)}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 border-t border-border/40 px-5 py-3">
        <Button
          variant="ghost"
          size="sm"
          className="h-7 px-2.5 text-[12px]"
          disabled={isCloning}
          onClick={(e) => {
            e.stopPropagation();
            onClone();
          }}
        >
          <Copy className="mr-1 h-3 w-3" />
          Clone
        </Button>
        {campaign.status === 'draft' && (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2.5 text-[12px] text-blue-600 hover:text-blue-700 dark:text-blue-400"
            onClick={(e) => {
              e.stopPropagation();
              onSend();
            }}
          >
            <Send className="mr-1 h-3 w-3" />
            Send
          </Button>
        )}
        <div className="flex-1" />
        <Button
          variant="ghost"
          size="sm"
          className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>
    </motion.div>
  );
}

function CampaignTable({
  campaigns,
  segmentMap,
  onView,
  onClone,
  onDelete,
  onSend,
  cloningId,
}: {
  campaigns: EmailCampaign[];
  segmentMap: Map<string, string>;
  onView: (c: EmailCampaign) => void;
  onClone: (c: EmailCampaign) => void;
  onDelete: (c: EmailCampaign) => void;
  onSend: (c: EmailCampaign) => void;
  cloningId: string | null;
}) {
  return (
    <div className="rounded-lg border border-border/60 overflow-hidden">
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-border/40 bg-muted/30">
            <th className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Name
            </th>
            <th className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Status
            </th>
            <th className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hidden md:table-cell">
              Segment
            </th>
            <th className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hidden lg:table-cell">
              Sent
            </th>
            <th className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hidden lg:table-cell">
              Opens
            </th>
            <th className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hidden lg:table-cell">
              Clicks
            </th>
            <th className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Date
            </th>
            <th className="px-4 py-2.5 w-10" />
          </tr>
        </thead>
        <tbody>
          {campaigns.map((campaign) => {
            const cfg = STATUS_CONFIG[campaign.status] ?? STATUS_CONFIG.draft;
            const segName = campaign.segmentId ? segmentMap.get(campaign.segmentId) : undefined;
            return (
              <tr
                key={campaign.id}
                className="border-b border-border/30 last:border-0 cursor-pointer transition-colors hover:bg-muted/20"
                onClick={() => onView(campaign)}
              >
                <td className="px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-foreground/90 truncate max-w-[240px]">
                      {campaign.name}
                    </p>
                    <p className="text-[11px] text-muted-foreground/70 truncate max-w-[240px]">
                      {campaign.subject}
                    </p>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium',
                      cfg.badge
                    )}
                  >
                    <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} />
                    {cfg.label}
                  </span>
                </td>
                <td className="px-4 py-3 hidden md:table-cell">
                  {segName ? (
                    <span className="text-[12px] text-muted-foreground">{segName}</span>
                  ) : (
                    <span className="text-[11px] text-muted-foreground/40">—</span>
                  )}
                </td>
                <td className="px-4 py-3 hidden lg:table-cell">
                  <span className="text-[12px] text-muted-foreground tabular-nums">
                    {campaign.sentCount}
                  </span>
                </td>
                <td className="px-4 py-3 hidden lg:table-cell">
                  <span className="text-[12px] text-muted-foreground tabular-nums">
                    {computeRate(campaign.openCount, campaign.sentCount)}
                  </span>
                </td>
                <td className="px-4 py-3 hidden lg:table-cell">
                  <span className="text-[12px] text-muted-foreground tabular-nums">
                    {computeRate(campaign.clickCount, campaign.sentCount)}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                    {formatDate(campaign.createdAt)}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted/50 transition-colors"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <MoreHorizontal className="h-3.5 w-3.5" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-[140px]">
                      <DropdownMenuItem onClick={() => onView(campaign)}>
                        <Eye className="mr-2 h-3.5 w-3.5" />
                        View
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => onClone(campaign)}
                        disabled={cloningId === campaign.id}
                      >
                        <Copy className="mr-2 h-3.5 w-3.5" />
                        Clone
                      </DropdownMenuItem>
                      {campaign.status === 'draft' && (
                        <DropdownMenuItem onClick={() => onSend(campaign)}>
                          <Send className="mr-2 h-3.5 w-3.5" />
                          Send
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem
                        className="text-destructive focus:text-destructive"
                        onClick={() => onDelete(campaign)}
                      >
                        <Trash2 className="mr-2 h-3.5 w-3.5" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function CommunicationsPage() {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<EmailCampaignStatus | undefined>();
  const [searchInput, setSearchInput] = useState('');
  const [dateFrom, setDateFrom] = useState<Date | undefined>();
  const [dateTo, setDateTo] = useState<Date | undefined>();
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('table');
  const [deleteTarget, setDeleteTarget] = useState<EmailCampaign | null>(null);
  const [cloningId, setCloningId] = useState<string | null>(null);

  const debouncedSearch = useDebounce(searchInput, 300);

  const {
    data: campaigns = [],
    isLoading,
    isError,
    refetch,
  } = useEmailCampaignListQuery({
    limit: 100,
    status: statusFilter,
    search: debouncedSearch || undefined,
  });

  const { data: segments = [] } = useSegmentListQuery({});
  const { createCampaign, deleteCampaign, sendCampaign } = useCommunicationMutations();

  const segmentMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of segments) {
      map.set(s.id, s.name);
    }
    return map;
  }, [segments]);

  const filteredCampaigns = useMemo(() => {
    let result = [...campaigns];

    if (dateFrom) {
      result = result.filter((c) => {
        const d = c.sentAt ? new Date(c.sentAt) : null;
        return d && d >= dateFrom;
      });
    }
    if (dateTo) {
      const to = new Date(dateTo);
      to.setHours(23, 59, 59, 999);
      result = result.filter((c) => {
        const d = c.sentAt ? new Date(c.sentAt) : null;
        return d && d <= to;
      });
    }

    result.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return result;
  }, [campaigns, dateFrom, dateTo]);

  const totalPages = Math.max(1, Math.ceil(filteredCampaigns.length / PAGE_SIZE));
  const paginatedCampaigns = useMemo(
    () => filteredCampaigns.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filteredCampaigns, page]
  );

  const handleStatusChange = useCallback((s: EmailCampaignStatus | undefined) => {
    setStatusFilter(s);
    setPage(1);
  }, []);

  const handleClone = useCallback(
    async (campaign: EmailCampaign) => {
      setCloningId(campaign.id);
      try {
        const cloned = await createCampaign.mutateAsync({
          name: `${campaign.name} (Copy)`,
          subject: campaign.subject,
          from_name: campaign.fromName,
          preview_text: campaign.previewText,
          html_content: campaign.htmlContent,
          text_content: campaign.textContent,
          segment_id: campaign.segmentId,
        });
        toast.success('Campaign cloned');
        router.push(`/dashboard/communications/${cloned.id}`);
      } catch (err: any) {
        toast.error(err?.message || 'Failed to clone campaign');
      } finally {
        setCloningId(null);
      }
    },
    [createCampaign, router]
  );

  const handleDeleteConfirm = useCallback(async () => {
    if (!deleteTarget) return;
    try {
      await deleteCampaign.mutateAsync(deleteTarget.id);
      toast.success('Campaign deleted');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to delete campaign');
    }
    setDeleteTarget(null);
  }, [deleteTarget, deleteCampaign]);

  const handleSend = useCallback(
    async (campaign: EmailCampaign) => {
      if (!campaign.segmentId) {
        toast.error('Campaign has no segment assigned. Edit the campaign first.');
        return;
      }
      try {
        await sendCampaign.mutateAsync(campaign.id);
        toast.success('Campaign is being sent');
      } catch (err: any) {
        toast.error(err?.message || 'Failed to send campaign');
      }
    },
    [sendCampaign]
  );

  return (
    <motion.div
      className="mx-auto max-w-6xl space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="flex items-start justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
            Communications
          </h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {filteredCampaigns.length} campaign{filteredCampaigns.length !== 1 ? 's' : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-0.5 rounded-md border border-border/60 bg-muted/20 p-0.5">
            <button
              type="button"
              className={cn(
                'flex items-center justify-center h-7 w-7 rounded transition-all',
                viewMode === 'table'
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
              onClick={() => setViewMode('table')}
              title="Table view"
            >
              <List className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              className={cn(
                'flex items-center justify-center h-7 w-7 rounded transition-all',
                viewMode === 'grid'
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
              onClick={() => setViewMode('grid')}
              title="Grid view"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
          </div>
          <Button size="sm" onClick={() => router.push('/dashboard/communications/new')}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            New Campaign
          </Button>
        </div>
      </motion.div>

      {/* Sub-navigation */}
      <motion.div variants={itemVariants}>
        <CommunicationsNav />
      </motion.div>

      {/* Search + Status + Date Filters */}
      <motion.div variants={itemVariants} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search campaigns by name or subject..."
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <Select
          value={statusFilter ?? '__all'}
          onValueChange={(val) =>
            handleStatusChange(val === '__all' ? undefined : (val as EmailCampaignStatus))
          }
        >
          <SelectTrigger className="w-[140px]">
            <Filter className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_TABS.map((tab) => (
              <SelectItem key={String(tab.value ?? '__all')} value={tab.value ?? '__all'}>
                {tab.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-2">
          <DatePicker
            date={dateFrom}
            onSelect={(d) => {
              setDateFrom(d);
              setPage(1);
            }}
            placeholder="From"
            className="w-[160px]"
          />
          <DatePicker
            date={dateTo}
            onSelect={(d) => {
              setDateTo(d);
              setPage(1);
            }}
            placeholder="To"
            className="w-[160px]"
          />
          {(dateFrom || dateTo) && (
            <Button
              variant="ghost"
              size="sm"
              className="h-9 px-2 text-[12px]"
              onClick={() => {
                setDateFrom(undefined);
                setDateTo(undefined);
                setPage(1);
              }}
            >
              Clear
            </Button>
          )}
        </div>
      </motion.div>

      {/* Content */}
      <motion.div variants={itemVariants}>
        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
              <AlertTriangle className="h-6 w-6 text-destructive" />
            </div>
            <p className="text-[14px] font-medium text-foreground">Failed to load campaigns</p>
            <p className="text-[13px] text-muted-foreground">
              Something went wrong. Please try again.
            </p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        ) : filteredCampaigns.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted">
              {campaigns.length === 0 ? (
                <Inbox className="h-7 w-7 text-muted-foreground" />
              ) : (
                <Search className="h-7 w-7 text-muted-foreground" />
              )}
            </div>
            <div className="text-center space-y-1">
              <p className="text-[14px] font-medium text-foreground">
                {campaigns.length === 0 ? 'No campaigns yet' : 'No campaigns match your filters'}
              </p>
              <p className="text-[13px] text-muted-foreground max-w-sm">
                {campaigns.length === 0
                  ? 'Create your first email campaign to reach your contacts and start building engagement.'
                  : 'Try adjusting your search, status filter, or date range.'}
              </p>
            </div>
            {campaigns.length === 0 && (
              <Button size="sm" onClick={() => router.push('/dashboard/communications/new')}>
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Create Campaign
              </Button>
            )}
          </div>
        ) : (
          <>
            {viewMode === 'grid' ? (
              <motion.div
                className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
                variants={containerVariants}
                initial="hidden"
                animate="visible"
              >
                {paginatedCampaigns.map((campaign) => (
                  <CampaignCard
                    key={campaign.id}
                    campaign={campaign}
                    segmentName={
                      campaign.segmentId ? segmentMap.get(campaign.segmentId) : undefined
                    }
                    onView={() => router.push(`/dashboard/communications/${campaign.id}`)}
                    onClone={() => handleClone(campaign)}
                    onDelete={() => setDeleteTarget(campaign)}
                    onSend={() => handleSend(campaign)}
                    isCloning={cloningId === campaign.id}
                  />
                ))}
              </motion.div>
            ) : (
              <CampaignTable
                campaigns={paginatedCampaigns}
                segmentMap={segmentMap}
                onView={(c) => router.push(`/dashboard/communications/${c.id}`)}
                onClone={handleClone}
                onDelete={setDeleteTarget}
                onSend={handleSend}
                cloningId={cloningId}
              />
            )}

            {totalPages > 1 && (
              <div className="mt-4 flex items-center justify-between border-t border-border/40 pt-4">
                <p className="text-[12px] text-muted-foreground">
                  Showing {(page - 1) * PAGE_SIZE + 1}–
                  {Math.min(page * PAGE_SIZE, filteredCampaigns.length)} of{' '}
                  {filteredCampaigns.length}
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

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete campaign?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete &ldquo;{deleteTarget?.name}&rdquo;. This action cannot be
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
