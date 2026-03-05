'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Button } from '@dl/ui/components/ui';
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
} from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@dl/ui/lib/utils';
import { containerVariants, itemVariants } from '@/lib/motion';
import { useEmailCampaignListQuery, useCommunicationMutations } from '@dl/api';
import type { EmailCampaign, EmailCampaignStatus } from '@dl/api';
import { formatDate } from '@/lib/format';
import { useActionDeps } from '@/lib/actions/use-action-deps';
import { communicationCapabilities } from '@/lib/actions/modules/communications';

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

function CampaignCard({
  campaign,
  onView,
  onDelete,
}: {
  campaign: EmailCampaign;
  onView: () => void;
  onDelete: () => void;
}) {
  const cfg = STATUS_CONFIG[campaign.status] ?? STATUS_CONFIG.draft;

  return (
    <div
      className="group cursor-pointer rounded-lg border border-border/60 bg-card p-4 transition-colors hover:bg-muted/30"
      onClick={onView}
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

      <div className="mt-3 flex items-center gap-4 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1">
          <Users className="h-3 w-3" />
          {campaign.sentCount} sent
        </span>
        <span className="flex items-center gap-1">
          <Eye className="h-3 w-3" />
          {campaign.openCount} opened
        </span>
        <span className="flex items-center gap-1">
          <MousePointerClick className="h-3 w-3" />
          {campaign.clickCount} clicked
        </span>
      </div>

      <div className="mt-2 flex items-center justify-between">
        <span className="text-[11px] text-muted-foreground">
          {campaign.sentAt ? `Sent ${formatDate(campaign.sentAt)}` : `Created ${formatDate(campaign.createdAt)}`}
        </span>
        <button
          className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export default function CommunicationsPage() {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<EmailCampaignStatus | undefined>();
  const [page, setPage] = useState(1);
  const { data: campaigns = [], isLoading, isError, refetch } = useEmailCampaignListQuery({
    limit: 100,
    status: statusFilter,
  });
  const { deleteCampaign, sendCampaign } = useCommunicationMutations();

  const actionDeps = useActionDeps({
    mutations: {
      remove: { mutate: deleteCampaign.mutate, mutateAsync: deleteCampaign.mutateAsync },
      send: { mutate: sendCampaign.mutate, mutateAsync: sendCampaign.mutateAsync },
    },
  });
  const { sheetState } = actionDeps;

  const deleteTarget = sheetState.getData<EmailCampaign>('delete-campaign');

  const totalPages = Math.max(1, Math.ceil(campaigns.length / PAGE_SIZE));
  const paginatedCampaigns = useMemo(
    () => campaigns.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [campaigns, page]
  );

  const handleDeleteConfirm = () => {
    if (!deleteTarget) return;
    const action = communicationCapabilities.groups
      .flatMap((g) => g.actions)
      .find((a) => a.id === 'delete');
    action?.execute(deleteTarget, actionDeps);
    sheetState.closeSheet('delete-campaign');
  };

  const statuses: (EmailCampaignStatus | undefined)[] = [undefined, 'draft', 'sent', 'sending', 'scheduled', 'failed'];
  const statusLabels: Record<string, string> = {
    undefined: 'All',
    draft: 'Drafts',
    sent: 'Sent',
    sending: 'Sending',
    scheduled: 'Scheduled',
    failed: 'Failed',
  };

  const handleStatusChange = (s: EmailCampaignStatus | undefined) => {
    setStatusFilter(s);
    setPage(1);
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
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
            Communications
          </h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {campaigns.length} campaign{campaigns.length !== 1 ? 's' : ''}
          </p>
        </div>
        <Button size="sm" onClick={() => router.push('/dashboard/communications/new')}>
          <Plus className="mr-1.5 h-3.5 w-3.5" />
          New Campaign
        </Button>
      </motion.div>

      <motion.div variants={itemVariants} className="flex gap-1.5">
        {statuses.map((s) => (
          <button
            key={String(s)}
            className={cn(
              'rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors',
              statusFilter === s
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted'
            )}
            onClick={() => handleStatusChange(s)}
          >
            {statusLabels[String(s)]}
          </button>
        ))}
      </motion.div>

      <motion.div variants={itemVariants}>
        {isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-32 animate-pulse rounded-lg border border-border/60 bg-muted/30"
              />
            ))}
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <AlertTriangle className="h-8 w-8 text-destructive" />
            <p className="text-[13px] text-muted-foreground">Failed to load campaigns</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        ) : campaigns.length === 0 ? (
          <EmptyState
            icon={Mail}
            title="No campaigns yet"
            description="Create your first email campaign to reach your contacts"
            action={
              <Button
                size="sm"
                onClick={() => router.push('/dashboard/communications/new')}
              >
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                New Campaign
              </Button>
            }
          />
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {paginatedCampaigns.map((campaign) => (
                <CampaignCard
                  key={campaign.id}
                  campaign={campaign}
                  onView={() => router.push(`/dashboard/communications/${campaign.id}`)}
                  onDelete={() => sheetState.openSheet('delete-campaign', campaign)}
                />
              ))}
            </div>

            {totalPages > 1 && (
              <div className="mt-4 flex items-center justify-between border-t border-border/40 pt-4">
                <p className="text-[12px] text-muted-foreground">
                  Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, campaigns.length)} of{' '}
                  {campaigns.length}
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

      <AlertDialog open={sheetState.isOpen('delete-campaign')} onOpenChange={(open) => !open && sheetState.closeSheet('delete-campaign')}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete campaign?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete &ldquo;{deleteTarget?.name}&rdquo;. This action cannot be undone.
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
