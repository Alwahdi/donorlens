'use client';

import { use, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { DetailPageShell } from '@dl/ui/components';
import { DataTable, Button, type ColumnDef } from '@dl/ui/components/ui';
import { Input } from '@dl/ui/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@dl/ui/components/ui/dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@dl/ui/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@dl/ui/components/ui/tabs';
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
  Megaphone,
  Users,
  Pencil,
  Copy,
  Trash2,
  ArrowLeft,
  ExternalLink,
  Play,
  Heart,
  Plus,
  AlertTriangle,
  Sparkles,
  Lightbulb,
  MoreHorizontal,
  Share2,
  Bookmark,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@dl/ui/lib/utils';
import { formatCurrency, formatDate, formatRelativeDate } from '@/lib/format';
import { containerVariants, itemVariants } from '@/lib/motion';
import { ActivityTimeline, type Activity } from '@/components/timeline/activity-timeline';
import { AuditHistory } from '@/components/audit/audit-history';
import { AddCampaignSheet } from '@/components/campaigns/add-campaign-sheet';
import { ShareCampaignDialog } from '@/components/campaigns/share-campaign-dialog';
import { RecordDonationSheet } from '@/components/donations/record-donation-sheet';
import {
  StatusChanger,
  BreathingArc,
  Narrative,
  NudgeActionButton,
  DonationFeed,
  CampaignDetailSkeleton,
} from '@/components/campaigns/detail';
import {
  useCampaignQuery,
  useCampaignMutations,
  useConnectAccountQuery,
  useCampaignInsightsQuery,
  type Campaign,
  type CampaignStatus,
} from '@dl/api';
import { ContextualInsightBar } from '@/components/ai/ContextualInsightBar';
import { useDonationsByCampaign, type Donation } from '@/hooks/use-donations';
import { useActionDeps } from '@/lib/actions';
import { useAuth } from '@/providers/AuthProvider';
import { useStreamPanel } from '@/providers/StreamPanelProvider';
import { PresenceAvatars } from '@/components/collaboration/PresenceAvatars';
import {
  useCampaignAnalysis,
  computeNudges,
  buildFeed,
  SENTIMENT_CONFIG,
  type FeedEntry,
} from '@/lib/campaign-detail';

// ─── Columns ──────────────────────────────────────────────────────────────────

const donorColumns: ColumnDef<Donation>[] = [
  {
    id: 'donor',
    accessorFn: (row: Donation) => row.donorName,
    header: 'Donor',
    cell: ({ row }) => {
      const d = row.original;
      return (
        <div className="flex items-center gap-3 py-0.5">
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${d.avatarColor}`}
          >
            {d.initials}
          </div>
          <span className="text-[13px] font-semibold">{d.donorName}</span>
        </div>
      );
    },
  },
  {
    accessorKey: 'amount',
    header: 'Amount',
    cell: ({ row }) => (
      <span className="text-[13px] font-semibold tabular-nums">
        {formatCurrency(row.original.amount)}
      </span>
    ),
  },
  {
    accessorKey: 'date',
    header: 'Date',
    cell: ({ row }) => (
      <span className="text-[12px] tabular-nums text-muted-foreground">
        {formatDate(row.original.date)}
      </span>
    ),
  },
];

// ─── Enriched Donation (single normalization shape) ──────────────────────────

interface EnrichedDonation {
  id: string;
  amount: number;
  donorName: string;
  date: string;
  initials: string;
  avatarColor: string;
}

function enrichDonations(donations: Donation[]): EnrichedDonation[] {
  return donations.map((d) => ({
    id: d.id,
    amount: Number(d.amount),
    donorName: d.donorName,
    date: d.date,
    initials: d.initials,
    avatarColor: d.avatarColor,
  }));
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function CampaignDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [donorFilter, setDonorFilter] = useState('');
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [recordDonationOpen, setRecordDonationOpen] = useState(false);

  const { user } = useAuth();
  const { sendAndOpen } = useStreamPanel();
  const { data: apiCampaign, isLoading, isError } = useCampaignQuery(id);
  const { data: campaignAIInsights = [] } = useCampaignInsightsQuery(id);
  const { update, remove, clone, saveAsTemplate } = useCampaignMutations();
  const { data: campaignDonations = [], isLoading: donationsLoading } = useDonationsByCampaign(
    apiCampaign?.id
  );
  const { data: connectAccount } = useConnectAccountQuery();
  const stripeReady = !!connectAccount?.chargesEnabled;

  const actionDeps = useActionDeps({
    mutations: { update, remove, clone },
    orgSlug: user?.orgSlug,
  });
  const { sheetState } = actionDeps;

  const campaign = apiCampaign
    ? { ...apiCampaign, status: apiCampaign.status as CampaignStatus }
    : null;

  // Single normalization pass — all derived data flows from this
  const enriched = useMemo(() => enrichDonations(campaignDonations), [campaignDonations]);

  const analysis = useCampaignAnalysis(apiCampaign, enriched);

  const nudges = useMemo(
    () => (campaign && analysis ? computeNudges(campaign, analysis) : []),
    [campaign, analysis]
  );

  const feedEntries = useMemo(
    () => (campaign ? buildFeed(enriched, campaign.goalAmount, campaign.donorCount) : []),
    [enriched, campaign]
  );

  const sortedDonations = useMemo(
    () => [...campaignDonations].sort((a: Donation, b: Donation) => b.amount - a.amount),
    [campaignDonations]
  );

  const activities: Activity[] = useMemo(
    () =>
      enriched
        .map((d) => ({
          id: d.id,
          type: 'donation' as const,
          title: `${d.donorName} donated ${formatCurrency(d.amount)}`,
          amount: d.amount,
          timestamp: new Date(d.date).toISOString(),
          user: 'System',
        }))
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    [enriched]
  );

  const pct =
    campaign && campaign.goalAmount > 0
      ? Math.min((campaign.raisedAmount / campaign.goalAmount) * 100, 100)
      : 0;

  const handleStatusChange = (status: CampaignStatus) =>
    update.mutate(
      { id, data: { status } },
      {
        onSuccess: () =>
          toast.success(
            status === 'active'
              ? 'Campaign launched!'
              : status === 'paused'
                ? 'Campaign paused'
                : status === 'completed'
                  ? 'Campaign marked complete'
                  : 'Campaign updated'
          ),
        onError: (err: Error) => toast.error(err.message || 'Failed to update campaign'),
      }
    );

  const handleDelete = () => {
    remove.mutate(id, {
      onSuccess: () => {
        toast.success('Campaign deleted');
        router.push('/dashboard/campaigns');
      },
      onError: (err: Error) => toast.error(err.message || 'Failed to delete campaign'),
    });
  };

  const handleClone = () => {
    if (!apiCampaign) return;
    clone.mutate(id, {
      onSuccess: (cloned: Campaign) => {
        toast.success(`Created "${cloned.name}" as draft`);
        router.push(`/dashboard/campaigns/${cloned.id}`);
      },
      onError: (err: Error) => toast.error(err.message || 'Failed to clone campaign'),
    });
  };

  const openTemplateDialog = () => {
    setTemplateName(apiCampaign?.name ?? '');
    setTemplateDialogOpen(true);
  };

  const handleSaveAsTemplate = () => {
    if (!apiCampaign || !templateName.trim()) return;
    saveAsTemplate.mutate(
      { id: apiCampaign.id, data: { templateName: templateName.trim() } },
      {
        onSuccess: () => {
          toast.success(`Saved "${templateName.trim()}" as template`);
          setTemplateDialogOpen(false);
        },
        onError: (err: Error) => toast.error(err.message || 'Failed to save template'),
      }
    );
  };

  if (isLoading) {
    return (
      <DetailPageShell maxWidth="full">
        <CampaignDetailSkeleton />
      </DetailPageShell>
    );
  }

  if (isError || !apiCampaign || !campaign) {
    return (
      <DetailPageShell maxWidth="full">
        <div className="flex h-64 flex-col items-center justify-center gap-3">
          <Megaphone className="h-8 w-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Campaign not found</p>
          <Button variant="outline" size="sm" onClick={() => router.push('/dashboard/campaigns')}>
            Back to campaigns
          </Button>
        </div>
      </DetailPageShell>
    );
  }

  const sentimentCfg = analysis ? SENTIMENT_CONFIG[analysis.sentiment] : null;
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    (typeof window !== 'undefined' ? window.location.origin : '');

  const donationCount = feedEntries.filter((e) => e.kind === 'donation').length;

  return (
    <DetailPageShell maxWidth="full">
      <motion.div
        className="space-y-5"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {/* ═══ BACK NAV ═══ */}
        <motion.div variants={itemVariants}>
          <Button
            variant="ghost"
            size="sm"
            className="-ml-2 gap-1.5 text-muted-foreground hover:text-foreground"
            onClick={() => router.push('/dashboard/campaigns')}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Campaigns
          </Button>
        </motion.div>

        {/* ═══ HERO HEADER ═══ */}
        <motion.div
          variants={itemVariants}
          className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between"
        >
          <div className="flex items-start gap-4 min-w-0 flex-1">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary shrink-0">
              <Megaphone className="h-6 w-6" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-semibold tracking-tight truncate">{campaign.name}</h1>
                <StatusChanger
                  status={campaign.status}
                  onChangeStatus={handleStatusChange}
                  loading={update.isPending}
                  stripeReady={stripeReady}
                />
                {sentimentCfg && (
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 text-[11px] font-medium',
                      sentimentCfg.color
                    )}
                  >
                    <span className={cn('h-1.5 w-1.5 rounded-full', sentimentCfg.dot)} />
                    {analysis!.momentum.score}/100
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3 text-[13px] text-muted-foreground">
                {campaign.type && <span>{campaign.type} Campaign</span>}
                {campaign.startDate && <span>Started {formatDate(campaign.startDate)}</span>}
                {campaign.endDate && <span>Ends {formatRelativeDate(campaign.endDate)}</span>}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <PresenceAvatars entityType="campaign" entityId={id} />
            <Button size="sm" variant="outline" onClick={() => setRecordDonationOpen(true)}>
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Record Donation
            </Button>
            {campaign.status === 'active' && campaign.slug && (
              <a
                href={`${appUrl}/c/${user?.orgSlug}/${campaign.slug}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button size="sm" className="bg-emerald-500 hover:bg-emerald-600 text-white">
                  <Heart className="mr-1.5 h-3.5 w-3.5" />
                  Donate
                </Button>
              </a>
            )}
            {campaign.status === 'draft' && (
              <Button
                size="sm"
                onClick={() => handleStatusChange('active')}
                disabled={update.isPending || !stripeReady}
                title={!stripeReady ? 'Set up Stripe in Settings before launching' : undefined}
                className="bg-emerald-500 hover:bg-emerald-600 text-white"
              >
                <Play className="mr-1.5 h-3.5 w-3.5" />
                Launch
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="outline" className="gap-1.5">
                  Actions
                  <MoreHorizontal className="h-3.5 w-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem
                  onClick={() => sheetState.openSheet('edit-campaign', apiCampaign)}
                >
                  <Pencil className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
                  Edit Campaign
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleClone} disabled={clone.isPending}>
                  <Copy className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
                  Duplicate
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setShareOpen(true)}>
                  <Share2 className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
                  Share
                </DropdownMenuItem>
                <DropdownMenuItem onClick={openTemplateDialog}>
                  <Bookmark className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
                  Save as Template
                </DropdownMenuItem>
                {campaign.status === 'active' && campaign.slug && (
                  <DropdownMenuItem asChild>
                    <a
                      href={`${appUrl}/c/${user?.orgSlug}/${campaign.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ExternalLink className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
                      View Public Page
                    </a>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => setDeleteOpen(true)}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5 mr-2" />
                  Delete Campaign
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </motion.div>

        {/* ═══ STRIPE SETUP BANNER ═══ */}
        {!stripeReady && (campaign.status === 'draft' || campaign.status === 'paused') && (
          <motion.div variants={itemVariants}>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/20 bg-amber-500/[0.06] px-4 py-3">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
                <p className="text-[13px] font-medium text-amber-700 dark:text-amber-400">
                  Connect Stripe to accept donations and launch campaigns
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="shrink-0 border-amber-500/30 text-amber-700 dark:text-amber-400 hover:bg-amber-500/10"
                onClick={() => router.push('/dashboard/settings')}
              >
                Set up Stripe
              </Button>
            </div>
          </motion.div>
        )}

        {/* ═══ LIVE BANNER ═══ */}
        {campaign.status === 'active' && campaign.slug && (
          <motion.div variants={itemVariants}>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] px-4 py-3">
              <div className="flex items-center gap-2.5">
                <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <p className="text-[13px] font-medium text-emerald-700 dark:text-emerald-400">
                  Campaign is live — donors can find and give via the public page
                </p>
              </div>
              <a
                href={`${appUrl}/c/${user?.orgSlug}/${campaign.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-[12px] font-medium text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300 transition-colors shrink-0"
              >
                View page <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </motion.div>
        )}

        {/* ═══ NLP NARRATIVE + ARC ═══ */}
        {analysis && (
          <motion.div variants={itemVariants}>
            <Card className="border-border/60 shadow-none overflow-hidden">
              <CardContent className="p-0">
                <div className="flex flex-col sm:flex-row items-center gap-4 px-5 py-4">
                  <BreathingArc
                    pct={pct}
                    raised={campaign.raisedAmount}
                    goal={campaign.goalAmount}
                    sentiment={analysis.sentiment}
                  />
                  <div className="flex-1 min-w-0 space-y-2">
                    <Narrative campaign={campaign} analysis={analysis} />
                    <div className="flex items-center gap-3 pt-1">
                      <button
                        onClick={() => router.push(`/dashboard/campaigns/${id}/ai`)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-primary/20 bg-primary/5 px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-primary/10 transition-colors"
                      >
                        <Sparkles className="h-3 w-3" />
                        Full Intelligence Report
                      </button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* ═══ NUDGES ═══ */}
        {nudges.length > 0 && (
          <motion.div variants={itemVariants}>
            <Card className="border-border/60 shadow-none">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <Lightbulb className="h-3.5 w-3.5" />
                  Suggested Actions
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0 space-y-2">
                {nudges.slice(0, 4).map((nudge, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2 text-[12px] leading-relaxed text-muted-foreground"
                  >
                    <span className="mt-1.5 h-1 w-1 rounded-full bg-muted-foreground/40 shrink-0" />
                    <span className="flex-1">
                      {nudge.text}
                      {nudge.action && (
                        <NudgeActionButton
                          action={nudge.action}
                          sendAndOpen={sendAndOpen}
                          onEdit={() => sheetState.openSheet('edit-campaign', apiCampaign)}
                          onShare={() => setShareOpen(true)}
                          onNavigate={(href) => router.push(href)}
                        />
                      )}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* ═══ AI INSIGHTS ═══ */}
        {campaignAIInsights.length > 0 && (
          <motion.div variants={itemVariants}>
            <ContextualInsightBar insights={campaignAIInsights} className="mt-4" />
          </motion.div>
        )}

        {/* ═══ TABS ═══ */}
        <motion.div variants={itemVariants}>
          <Tabs defaultValue="feed" className="space-y-4">
            <TabsList variant="pills" className="w-full justify-start">
              <TabsTrigger value="feed" variant="pills">
                Activity Feed
                {donationCount > 0 && (
                  <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] tabular-nums">
                    {donationCount}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="donors" variant="pills">
                Donors
                {campaign.donorCount > 0 && (
                  <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] tabular-nums">
                    {campaign.donorCount}
                  </span>
                )}
              </TabsTrigger>
              <TabsTrigger value="timeline" variant="pills">
                Timeline
              </TabsTrigger>
              <TabsTrigger value="history" variant="pills">
                History
              </TabsTrigger>
            </TabsList>

            <TabsContent value="feed" className="mt-0">
              <DonationFeed entries={feedEntries} />
            </TabsContent>

            <TabsContent value="donors" className="mt-0">
              <DataTable
                columns={donorColumns}
                data={sortedDonations}
                globalFilter={donorFilter}
                onGlobalFilterChange={setDonorFilter}
                pagination={{ pageIndex: 0, pageSize: 10, pageSizeOptions: [10, 20, 50] }}
                loading={donationsLoading}
                emptyState={
                  <div className="flex flex-col items-center gap-2 py-8">
                    <Users className="h-8 w-8 text-muted-foreground/30" />
                    <p className="text-[13px] text-muted-foreground">No donations yet</p>
                  </div>
                }
                density="normal"
              />
            </TabsContent>

            <TabsContent value="timeline" className="mt-0">
              <ActivityTimeline activities={activities} />
            </TabsContent>

            <TabsContent value="history" className="mt-0">
              <AuditHistory resourceType="campaign" resourceId={id} />
            </TabsContent>
          </Tabs>
        </motion.div>
      </motion.div>

      {/* ═══ SHEETS & DIALOGS ═══ */}
      <AddCampaignSheet
        open={sheetState.isOpen('edit-campaign')}
        onClose={() => sheetState.closeSheet('edit-campaign')}
        campaign={sheetState.getData<Campaign>('edit-campaign') ?? apiCampaign}
      />

      <ShareCampaignDialog
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        campaign={apiCampaign}
        orgSlug={user?.orgSlug}
      />

      <Dialog open={templateDialogOpen} onOpenChange={setTemplateDialogOpen}>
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
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSaveAsTemplate()}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setTemplateDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSaveAsTemplate}
              disabled={!templateName.trim() || saveAsTemplate.isPending}
            >
              {saveAsTemplate.isPending ? 'Saving...' : 'Save Template'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this campaign?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove <strong>{campaign.name}</strong> and all associated data.
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDelete}
              disabled={remove.isPending}
            >
              {remove.isPending ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <RecordDonationSheet
        open={recordDonationOpen}
        onClose={() => setRecordDonationOpen(false)}
        defaultCampaignId={id}
      />
    </DetailPageShell>
  );
}
