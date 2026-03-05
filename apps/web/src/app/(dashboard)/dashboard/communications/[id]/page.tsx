'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Button, Input, Label } from '@dl/ui/components/ui';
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
  ArrowLeft,
  Send,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Pencil,
  X,
  Save,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@dl/ui/lib/utils';
import { containerVariants, itemVariants } from '@/lib/motion';
import { useEmailCampaignDetailQuery, useEmailCampaignStatsQuery, useCommunicationMutations } from '@dl/api';
import type { EmailCampaignStatus } from '@dl/api';
import { formatDate } from '@/lib/format';
import { useActionDeps } from '@/lib/actions/use-action-deps';
import { communicationCapabilities } from '@/lib/actions/modules/communications';
import { CampaignStatsDisplay } from '@/components/communications/CampaignStats';
import { EmailEditor } from '@/components/communications/EmailEditor';
import { EmailPreview } from '@/components/communications/EmailPreview';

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

type DetailTab = 'details' | 'preview' | 'stats';

export default function CampaignDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: campaign, isLoading } = useEmailCampaignDetailQuery(id);
  const { data: stats } = useEmailCampaignStatsQuery(id);
  const { sendCampaign, updateCampaign, deleteCampaign } = useCommunicationMutations();

  const actionDeps = useActionDeps({
    mutations: {
      remove: { mutate: deleteCampaign.mutate, mutateAsync: deleteCampaign.mutateAsync },
      send: { mutate: sendCampaign.mutate, mutateAsync: sendCampaign.mutateAsync },
    },
  });
  const { sheetState } = actionDeps;

  const [activeTab, setActiveTab] = useState<DetailTab>('details');
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editSubject, setEditSubject] = useState('');
  const [editFromName, setEditFromName] = useState('');
  const [editPreviewText, setEditPreviewText] = useState('');
  const [editHtmlContent, setEditHtmlContent] = useState('');

  const handleSendConfirm = async () => {
    sheetState.closeSheet('send-campaign');
    if (!campaign) return;
    const action = communicationCapabilities.groups
      .flatMap((g) => g.actions)
      .find((a) => a.id === 'send-campaign');
    try {
      await action?.execute(campaign, actionDeps);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to send campaign');
    }
  };

  const startEditing = () => {
    if (!campaign) return;
    setEditName(campaign.name);
    setEditSubject(campaign.subject);
    setEditFromName(campaign.fromName || '');
    setEditPreviewText(campaign.previewText || '');
    setEditHtmlContent(campaign.htmlContent);
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setIsEditing(false);
  };

  const handleSaveEdit = async () => {
    if (!editName.trim() || !editSubject.trim()) {
      toast.error('Name and subject are required');
      return;
    }
    try {
      await updateCampaign.mutateAsync({
        id,
        data: {
          name: editName,
          subject: editSubject,
          from_name: editFromName || undefined,
          preview_text: editPreviewText || undefined,
          html_content: editHtmlContent,
        },
      });
      toast.success('Campaign updated');
      setIsEditing(false);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update campaign');
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 animate-pulse rounded bg-muted" />
        <div className="h-32 animate-pulse rounded-lg border bg-muted/30" />
        <div className="grid gap-3 sm:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-lg border bg-muted/30" />
          ))}
        </div>
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className="text-center py-16 text-muted-foreground">Campaign not found</div>
    );
  }

  const cfg = STATUS_CONFIG[campaign.status] ?? STATUS_CONFIG.draft;
  const canSend = campaign.status === 'draft' || campaign.status === 'scheduled';
  const canEdit = campaign.status === 'draft' || campaign.status === 'scheduled';

  const tabs: { key: DetailTab; label: string }[] = [
    { key: 'details', label: 'Details' },
    { key: 'preview', label: 'Preview' },
    ...(stats ? [{ key: 'stats' as const, label: 'Stats' }] : []),
  ];

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants} className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <button
            className="flex h-8 w-8 items-center justify-center rounded-md border border-border/60 text-muted-foreground hover:bg-muted transition-colors"
            onClick={() => router.push('/dashboard/communications')}
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
                {campaign.name}
              </h1>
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
            <p className="text-[13px] text-muted-foreground">{campaign.subject}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {canEdit && !isEditing && (
            <Button variant="outline" size="sm" onClick={startEditing}>
              <Pencil className="mr-1.5 h-3.5 w-3.5" />
              Edit
            </Button>
          )}
          {isEditing && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={cancelEditing}
                disabled={updateCampaign.isPending}
              >
                <X className="mr-1.5 h-3.5 w-3.5" />
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleSaveEdit}
                disabled={updateCampaign.isPending}
              >
                <Save className="mr-1.5 h-3.5 w-3.5" />
                {updateCampaign.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </>
          )}
          {canSend && !isEditing && (
            <Button
              size="sm"
              onClick={() => sheetState.openSheet('send-campaign')}
              disabled={sendCampaign.isPending}
            >
              <Send className="mr-1.5 h-3.5 w-3.5" />
              {sendCampaign.isPending ? 'Sending...' : 'Send Campaign'}
            </Button>
          )}
        </div>
      </motion.div>

      {/* Tabs */}
      <motion.div variants={itemVariants}>
        <div className="flex gap-1 border-b border-border/60">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              className={cn(
                'px-3 py-2 text-[13px] font-medium transition-colors border-b-2 -mb-px',
                activeTab === tab.key
                  ? 'border-primary text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </motion.div>

      {/* Tab Content */}
      {activeTab === 'details' && (
        <motion.div variants={itemVariants} className="space-y-4">
          {isEditing ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-border/60 bg-card p-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="editName" className="text-[12px] font-medium">
                      Campaign Name
                    </Label>
                    <Input
                      id="editName"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="editSubject" className="text-[12px] font-medium">
                      Email Subject
                    </Label>
                    <Input
                      id="editSubject"
                      value={editSubject}
                      onChange={(e) => setEditSubject(e.target.value)}
                    />
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="editFromName" className="text-[12px] font-medium">
                      From Name
                    </Label>
                    <Input
                      id="editFromName"
                      value={editFromName}
                      onChange={(e) => setEditFromName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="editPreviewText" className="text-[12px] font-medium">
                      Preview Text
                    </Label>
                    <Input
                      id="editPreviewText"
                      value={editPreviewText}
                      onChange={(e) => setEditPreviewText(e.target.value)}
                    />
                  </div>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[12px] font-medium">Email Content</Label>
                <EmailEditor
                  value={editHtmlContent}
                  onChange={setEditHtmlContent}
                />
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-border/60 bg-card p-4 space-y-3">
              <div className="grid gap-4 sm:grid-cols-3 text-[12px]">
                <div>
                  <span className="text-muted-foreground">From</span>
                  <p className="font-medium text-foreground">{campaign.fromName || '(default)'}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Created</span>
                  <p className="font-medium text-foreground">{formatDate(campaign.createdAt)}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">
                    {campaign.sentAt ? 'Sent' : 'Last Updated'}
                  </span>
                  <p className="font-medium text-foreground">
                    {formatDate(campaign.sentAt || campaign.updatedAt)}
                  </p>
                </div>
              </div>
              {campaign.previewText && (
                <div className="text-[12px]">
                  <span className="text-muted-foreground">Preview Text</span>
                  <p className="font-medium text-foreground">{campaign.previewText}</p>
                </div>
              )}
            </div>
          )}
        </motion.div>
      )}

      {activeTab === 'preview' && (
        <motion.div variants={itemVariants}>
          <EmailPreview html={campaign.htmlContent} />
        </motion.div>
      )}

      {activeTab === 'stats' && stats && (
        <motion.div variants={itemVariants}>
          <CampaignStatsDisplay stats={stats} />
        </motion.div>
      )}
      <AlertDialog open={sheetState.isOpen('send-campaign')} onOpenChange={(open) => !open && sheetState.closeSheet('send-campaign')}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Send Campaign</AlertDialogTitle>
            <AlertDialogDescription>
              This will send &ldquo;{campaign.name}&rdquo; to all recipients in the selected segment. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleSendConfirm}>
              Send Now
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  );
}
