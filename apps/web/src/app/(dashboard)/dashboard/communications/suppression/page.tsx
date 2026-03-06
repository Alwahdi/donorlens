'use client';

import { useState, useCallback } from 'react';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Button, Input, Label } from '@dl/ui/components/ui';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@dl/ui/components/ui/dialog';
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
  ShieldBan,
  AlertTriangle,
  RefreshCw,
  Plus,
  ChevronLeft,
  ChevronRight,
  UserX,
  ShieldAlert,
  ShieldCheck,
  Mail,
  Bug,
  Ban,
  Hand,
} from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@dl/ui/lib/utils';
import { containerVariants, itemVariants } from '@/lib/motion';
import { CommunicationsNav } from '@/components/communications/CommunicationsNav';
import { formatDate } from '@/lib/format';
import type { SuppressionEntry, SuppressionStats, SuppressionReason } from '@dl/api';

const PAGE_SIZE = 20;

interface ContactPreference {
  id: string;
  contactId: string;
  firstName: string;
  lastName: string;
  email: string;
  optedOutAt: string;
}

interface PaginatedResponse<T> {
  data: T[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

function useSuppressionListQuery(params: { page: number; limit: number; reason?: SuppressionReason }) {
  return useQuery<PaginatedResponse<SuppressionEntry>>({
    queryKey: ['suppression-list', params],
    queryFn: async () => {
      const { apiClient } = await import('@dl/api');
      const qs = new URLSearchParams();
      qs.set('page', String(params.page));
      qs.set('limit', String(params.limit));
      if (params.reason) qs.set('reason', params.reason);
      return apiClient.get<PaginatedResponse<SuppressionEntry>>(
        `/api/communications/suppression?${qs.toString()}`
      );
    },
    staleTime: 30 * 1000,
  });
}

function useSuppressionStatsQuery() {
  return useQuery<SuppressionStats>({
    queryKey: ['suppression-stats'],
    queryFn: async () => {
      const { apiClient } = await import('@dl/api');
      return apiClient.get<SuppressionStats>('/api/communications/suppression/stats');
    },
    staleTime: 30 * 1000,
  });
}

function usePreferencesListQuery(params: { page: number; limit: number }) {
  return useQuery<PaginatedResponse<ContactPreference>>({
    queryKey: ['preferences-list', params],
    queryFn: async () => {
      const { apiClient } = await import('@dl/api');
      const qs = new URLSearchParams();
      qs.set('page', String(params.page));
      qs.set('limit', String(params.limit));
      return apiClient.get<PaginatedResponse<ContactPreference>>(
        `/api/communications/preferences?${qs.toString()}`
      );
    },
    staleTime: 30 * 1000,
  });
}

function useSuppressionMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['suppression-list'] });
    queryClient.invalidateQueries({ queryKey: ['suppression-stats'] });
  };

  const addSuppression = useMutation({
    mutationFn: async (data: { email: string; reason?: SuppressionReason }) => {
      const { apiClient } = await import('@dl/api');
      return apiClient.post('/api/communications/suppression', data);
    },
    onSuccess: () => invalidate(),
  });

  const removeSuppression = useMutation({
    mutationFn: async (id: string) => {
      const { apiClient } = await import('@dl/api');
      return apiClient.delete<void>(`/api/communications/suppression/${id}`);
    },
    onSuccess: () => invalidate(),
  });

  const bulkUnsuppress = useMutation({
    mutationFn: async (ids: string[]) => {
      const { apiClient } = await import('@dl/api');
      return apiClient.post('/api/communications/suppression/bulk-remove', { ids });
    },
    onSuccess: () => invalidate(),
  });

  const optBackIn = useMutation({
    mutationFn: async (contactId: string) => {
      const { apiClient } = await import('@dl/api');
      return apiClient.post(`/api/communications/preferences/${contactId}/opt-in`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['preferences-list'] });
      invalidate();
    },
  });

  return { addSuppression, removeSuppression, bulkUnsuppress, optBackIn };
}

const REASON_CONFIG: Record<SuppressionReason, { label: string; badge: string; icon: React.ElementType }> = {
  hard_bounce: {
    label: 'Hard Bounce',
    badge: 'bg-red-500/10 text-red-600 border-red-500/20',
    icon: Ban,
  },
  soft_bounce: {
    label: 'Soft Bounce',
    badge: 'bg-amber-500/10 text-amber-700 border-amber-500/20',
    icon: Bug,
  },
  spam_complaint: {
    label: 'Spam Complaint',
    badge: 'bg-orange-500/10 text-orange-700 border-orange-500/20',
    icon: ShieldAlert,
  },
  manual: {
    label: 'Manual',
    badge: 'bg-slate-500/10 text-slate-600 border-slate-500/20',
    icon: Hand,
  },
  unsubscribe: {
    label: 'Unsubscribe',
    badge: 'bg-purple-500/10 text-purple-700 border-purple-500/20',
    icon: UserX,
  },
};

const STAT_CARDS: { key: keyof SuppressionStats; label: string; icon: React.ElementType; color: string }[] = [
  { key: 'hardBounce', label: 'Hard Bounce', icon: Ban, color: 'text-red-500' },
  { key: 'softBounce', label: 'Soft Bounce', icon: Bug, color: 'text-amber-500' },
  { key: 'spamComplaint', label: 'Spam Complaint', icon: ShieldAlert, color: 'text-orange-500' },
  { key: 'manual', label: 'Manual', icon: Hand, color: 'text-slate-500' },
  { key: 'unsubscribe', label: 'Unsubscribe', icon: UserX, color: 'text-purple-500' },
  { key: 'total', label: 'Total Suppressed', icon: ShieldBan, color: 'text-foreground' },
];

function Pagination({
  page,
  totalPages,
  total,
  pageSize,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onPageChange: (p: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between border-t border-border/40 pt-4">
      <p className="text-[12px] text-muted-foreground">
        Showing {(page - 1) * pageSize + 1}--{Math.min(page * pageSize, total)} of {total}
      </p>
      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="sm"
          className="h-7 w-7 p-0"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </Button>
        {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
          let p: number;
          if (totalPages <= 5) {
            p = i + 1;
          } else if (page <= 3) {
            p = i + 1;
          } else if (page >= totalPages - 2) {
            p = totalPages - 4 + i;
          } else {
            p = page - 2 + i;
          }
          return (
            <Button
              key={p}
              variant={p === page ? 'default' : 'outline'}
              size="sm"
              className="h-7 w-7 p-0 text-[12px]"
              onClick={() => onPageChange(p)}
            >
              {p}
            </Button>
          );
        })}
        <Button
          variant="outline"
          size="sm"
          className="h-7 w-7 p-0"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

function SuppressionListTab() {
  const [page, setPage] = useState(1);
  const [reasonFilter, setReasonFilter] = useState<SuppressionReason | ''>('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [addOpen, setAddOpen] = useState(false);
  const [addEmail, setAddEmail] = useState('');
  const [unsuppressTarget, setUnsuppressTarget] = useState<SuppressionEntry | null>(null);

  const { data, isLoading, isError, refetch } = useSuppressionListQuery({
    page,
    limit: PAGE_SIZE,
    reason: reasonFilter || undefined,
  });
  const { addSuppression, removeSuppression, bulkUnsuppress } = useSuppressionMutations();

  const entries = data?.data ?? [];
  const meta = data?.meta ?? { total: 0, page: 1, limit: PAGE_SIZE, totalPages: 1 };

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selected.size === entries.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(entries.map((e) => e.id)));
    }
  };

  const handleAdd = async () => {
    if (!addEmail.trim()) return;
    try {
      await addSuppression.mutateAsync({ email: addEmail.trim(), reason: 'manual' });
      toast.success('Email added to suppression list');
      setAddEmail('');
      setAddOpen(false);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to add suppression');
    }
  };

  const handleUnsuppress = async () => {
    if (!unsuppressTarget) return;
    try {
      await removeSuppression.mutateAsync(unsuppressTarget.id);
      toast.success('Email removed from suppression list');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to unsuppress');
    }
    setUnsuppressTarget(null);
  };

  const handleBulkUnsuppress = async () => {
    if (selected.size === 0) return;
    try {
      await bulkUnsuppress.mutateAsync(Array.from(selected));
      toast.success(`${selected.size} email${selected.size !== 1 ? 's' : ''} unsuppressed`);
      setSelected(new Set());
    } catch (err: any) {
      toast.error(err?.message || 'Failed to unsuppress');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <select
            className={cn(
              'flex h-8 rounded-md border border-input bg-transparent px-2 py-1 text-[12px]',
              'shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring'
            )}
            value={reasonFilter}
            onChange={(e) => {
              setReasonFilter(e.target.value as SuppressionReason | '');
              setPage(1);
            }}
          >
            <option value="">All reasons</option>
            <option value="hard_bounce">Hard Bounce</option>
            <option value="soft_bounce">Soft Bounce</option>
            <option value="spam_complaint">Spam Complaint</option>
            <option value="manual">Manual</option>
            <option value="unsubscribe">Unsubscribe</option>
          </select>
          {selected.size > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-[12px]"
              onClick={handleBulkUnsuppress}
              disabled={bulkUnsuppress.isPending}
            >
              <ShieldCheck className="mr-1 h-3 w-3" />
              Unsuppress ({selected.size})
            </Button>
          )}
        </div>
        <Button size="sm" className="h-8 text-[12px]" onClick={() => setAddOpen(true)}>
          <Plus className="mr-1 h-3 w-3" />
          Add Suppression
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-12 animate-pulse rounded-md bg-muted/30" />
          ))}
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center justify-center py-12 gap-3">
          <AlertTriangle className="h-6 w-6 text-destructive" />
          <p className="text-[13px] text-muted-foreground">Failed to load suppression list</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      ) : entries.length === 0 ? (
        <EmptyState
          icon={ShieldBan}
          title="No suppressed emails"
          description={reasonFilter ? 'No entries match the selected filter' : 'Your suppression list is empty'}
          className="py-12"
        />
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border border-border/60">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-border/40 bg-muted/20 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  <th className="px-3 py-2.5 w-8">
                    <input
                      type="checkbox"
                      className="h-3.5 w-3.5 rounded border-border"
                      checked={selected.size === entries.length && entries.length > 0}
                      onChange={toggleAll}
                    />
                  </th>
                  <th className="px-3 py-2.5">Email</th>
                  <th className="px-3 py-2.5">Reason</th>
                  <th className="px-3 py-2.5 text-right">Bounce Count</th>
                  <th className="px-3 py-2.5">Suppressed</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => {
                  const cfg = REASON_CONFIG[entry.reason] ?? REASON_CONFIG.manual;
                  return (
                    <tr
                      key={entry.id}
                      className="border-b border-border/20 last:border-0 hover:bg-muted/20 transition-colors"
                    >
                      <td className="px-3 py-2.5">
                        <input
                          type="checkbox"
                          className="h-3.5 w-3.5 rounded border-border"
                          checked={selected.has(entry.id)}
                          onChange={() => toggleSelect(entry.id)}
                        />
                      </td>
                      <td className="px-3 py-2.5 font-medium text-foreground">{entry.email}</td>
                      <td className="px-3 py-2.5">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium',
                            cfg.badge
                          )}
                        >
                          {cfg.label}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right text-muted-foreground">
                        {entry.bounceCount}
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {formatDate(entry.suppressedAt)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-[11px]"
                          onClick={() => setUnsuppressTarget(entry)}
                        >
                          Unsuppress
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Pagination
            page={meta.page}
            totalPages={meta.totalPages}
            total={meta.total}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </>
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Add Suppression</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="sup-email" className="text-[12px] font-medium">
                Email Address
              </Label>
              <Input
                id="sup-email"
                type="email"
                placeholder="email@example.com"
                value={addEmail}
                onChange={(e) => setAddEmail(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleAdd}
              disabled={!addEmail.trim() || addSuppression.isPending}
            >
              {addSuppression.isPending ? 'Adding...' : 'Add'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!unsuppressTarget} onOpenChange={(open) => !open && setUnsuppressTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Unsuppress email?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove &ldquo;{unsuppressTarget?.email}&rdquo; from the suppression list.
              Emails will be delivered to this address again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleUnsuppress}>Unsuppress</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function OptedOutTab() {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, refetch } = usePreferencesListQuery({ page, limit: PAGE_SIZE });
  const { optBackIn } = useSuppressionMutations();
  const [optInTarget, setOptInTarget] = useState<ContactPreference | null>(null);

  const contacts = data?.data ?? [];
  const meta = data?.meta ?? { total: 0, page: 1, limit: PAGE_SIZE, totalPages: 1 };

  const handleOptIn = async () => {
    if (!optInTarget) return;
    try {
      await optBackIn.mutateAsync(optInTarget.contactId);
      toast.success(`${optInTarget.firstName} ${optInTarget.lastName} opted back in`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to opt back in');
    }
    setOptInTarget(null);
  };

  return (
    <div className="space-y-4">
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-12 animate-pulse rounded-md bg-muted/30" />
          ))}
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center justify-center py-12 gap-3">
          <AlertTriangle className="h-6 w-6 text-destructive" />
          <p className="text-[13px] text-muted-foreground">Failed to load opted-out contacts</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      ) : contacts.length === 0 ? (
        <EmptyState
          icon={UserX}
          title="No opted-out contacts"
          description="All contacts are currently opted in to receive emails"
          className="py-12"
        />
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border border-border/60">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-border/40 bg-muted/20 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  <th className="px-3 py-2.5">Name</th>
                  <th className="px-3 py-2.5">Email</th>
                  <th className="px-3 py-2.5">Opted Out</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {contacts.map((c) => (
                  <tr
                    key={c.id}
                    className="border-b border-border/20 last:border-0 hover:bg-muted/20 transition-colors"
                  >
                    <td className="px-3 py-2.5 font-medium text-foreground">
                      {c.firstName} {c.lastName}
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground">{c.email}</td>
                    <td className="px-3 py-2.5 text-muted-foreground">
                      {formatDate(c.optedOutAt)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-[11px]"
                        onClick={() => setOptInTarget(c)}
                      >
                        Opt Back In
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            page={meta.page}
            totalPages={meta.totalPages}
            total={meta.total}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </>
      )}

      <AlertDialog open={!!optInTarget} onOpenChange={(open) => !open && setOptInTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Opt contact back in?</AlertDialogTitle>
            <AlertDialogDescription>
              This will re-enable email delivery for {optInTarget?.firstName} {optInTarget?.lastName} ({optInTarget?.email}).
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleOptIn}>Opt Back In</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function SuppressionPage() {
  const [activeTab, setActiveTab] = useState<'suppression' | 'opted-out'>('suppression');
  const { data: stats } = useSuppressionStatsQuery();

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants}>
        <CommunicationsNav />
      </motion.div>

      <motion.div variants={itemVariants} className="flex items-start justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
            Email Suppression & Preferences
          </h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Manage bounced, suppressed, and unsubscribed email addresses
          </p>
        </div>
      </motion.div>

      {stats && (
        <motion.div
          variants={itemVariants}
          className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6"
        >
          {STAT_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.key}
                className="rounded-lg border border-border/60 bg-card p-3"
              >
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <Icon className={cn('h-3 w-3', card.color)} />
                  {card.label}
                </div>
                <p className="mt-1 text-[20px] font-semibold text-foreground tracking-tight">
                  {stats[card.key].toLocaleString('en-US')}
                </p>
              </div>
            );
          })}
        </motion.div>
      )}

      <motion.div variants={itemVariants}>
        <div className="flex gap-1.5 border-b border-border/40 pb-px">
          <button
            className={cn(
              'px-3 py-1.5 text-[13px] font-medium transition-colors border-b-2 -mb-px',
              activeTab === 'suppression'
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
            onClick={() => setActiveTab('suppression')}
          >
            Suppression List
          </button>
          <button
            className={cn(
              'px-3 py-1.5 text-[13px] font-medium transition-colors border-b-2 -mb-px',
              activeTab === 'opted-out'
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
            onClick={() => setActiveTab('opted-out')}
          >
            Opted-Out Contacts
          </button>
        </div>
      </motion.div>

      <motion.div variants={itemVariants}>
        {activeTab === 'suppression' ? <SuppressionListTab /> : <OptedOutTab />}
      </motion.div>
    </motion.div>
  );
}
