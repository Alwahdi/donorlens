'use client';

import { useState, useMemo, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Button, Input, Label } from '@dl/ui/components/ui';
import { Badge } from '@dl/ui/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import { Textarea } from '@dl/ui/components/ui/textarea';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@dl/ui/components/ui/table';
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
  Copy,
  FileText,
  CalendarClock,
  ShieldCheck,
  FlaskConical,
  Plus,
  Trash2,
  Trophy,
  Mail,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Info,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@dl/ui/lib/utils';
import { containerVariants, itemVariants } from '@/lib/motion';
import {
  useEmailCampaignDetailQuery,
  useEmailCampaignStatsQuery,
  useCampaignRecipientsQuery,
  useEmailCampaignVariantsQuery,
  useCommunicationMutations,
} from '@dl/api';
import type {
  EmailCampaignStatus,
  EmailCampaignSendStatus,
  EmailValidationResult,
  EmailTemplateCategory,
} from '@dl/api';
import { formatDate, formatDateTime } from '@/lib/format';
import { CampaignStatsDisplay } from '@/components/communications/CampaignStats';
import { EmailEditor } from '@/components/communications/EmailEditor';
import { EmailPreview } from '@/components/communications/EmailPreview';

// ---------------------------------------------------------------------------
// Status configuration
// ---------------------------------------------------------------------------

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

const RECIPIENT_STATUS_BADGE: Record<string, string> = {
  pending: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  sent: 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300',
  delivered: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300',
  opened: 'bg-violet-100 text-violet-700 dark:bg-violet-900 dark:text-violet-300',
  clicked: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300',
  bounced: 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300',
  failed: 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300',
  unsubscribed: 'bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300',
};

const TEMPLATE_CATEGORIES: { value: EmailTemplateCategory; label: string }[] = [
  { value: 'general', label: 'General' },
  { value: 'newsletter', label: 'Newsletter' },
  { value: 'announcement', label: 'Announcement' },
  { value: 'fundraising', label: 'Fundraising' },
  { value: 'event', label: 'Event' },
  { value: 'receipt', label: 'Receipt' },
  { value: 'onboarding', label: 'Onboarding' },
  { value: 'follow-up', label: 'Follow-up' },
];

const TIMEZONES = [
  { value: 'UTC', label: 'UTC' },
  { value: 'America/New_York', label: 'EST (Eastern)' },
  { value: 'America/Chicago', label: 'CST (Central)' },
  { value: 'America/Denver', label: 'MST (Mountain)' },
  { value: 'America/Los_Angeles', label: 'PST (Pacific)' },
];

type DetailTab = 'details' | 'preview' | 'stats' | 'recipients' | 'ab-variants';

// ---------------------------------------------------------------------------
// Validation panel component
// ---------------------------------------------------------------------------

function ValidationPanel({ result, onClose }: { result: EmailValidationResult; onClose: () => void }) {
  const scoreColor =
    result.score > 80
      ? 'text-emerald-600 dark:text-emerald-400'
      : result.score > 50
        ? 'text-amber-600 dark:text-amber-400'
        : 'text-red-600 dark:text-red-400';

  const scoreBg =
    result.score > 80
      ? 'bg-emerald-500'
      : result.score > 50
        ? 'bg-amber-500'
        : 'bg-red-500';

  const severityIcon = (severity: string) => {
    switch (severity) {
      case 'error':
        return <XCircle className="h-4 w-4 text-red-500 shrink-0" />;
      case 'warning':
        return <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />;
      default:
        return <Info className="h-4 w-4 text-blue-500 shrink-0" />;
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden"
    >
      <div className="rounded-lg border border-border/60 bg-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-muted-foreground" />
              <span className="text-[13px] font-medium">Validation Score</span>
            </div>
            <div className="flex items-center gap-2">
              <span className={cn('text-[22px] font-bold tabular-nums', scoreColor)}>
                {result.score}
              </span>
              <span className="text-[11px] text-muted-foreground">/100</span>
            </div>
            <div className="h-2 w-24 rounded-full bg-muted overflow-hidden">
              <div
                className={cn('h-full rounded-full transition-all', scoreBg)}
                style={{ width: `${result.score}%` }}
              />
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} className="h-7 w-7 p-0">
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
        {result.issues.length > 0 && (
          <div className="space-y-1.5">
            {result.issues.map((issue, i) => (
              <div
                key={i}
                className="flex items-start gap-2 rounded-md bg-muted/50 px-3 py-2 text-[12px]"
              >
                {severityIcon(issue.severity)}
                <span className="text-foreground">{issue.message}</span>
              </div>
            ))}
          </div>
        )}
        {result.issues.length === 0 && (
          <p className="text-[12px] text-emerald-600 dark:text-emerald-400">
            No issues found. Your campaign looks great!
          </p>
        )}
      </div>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Main page component
// ---------------------------------------------------------------------------

export default function CampaignDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: campaign, isLoading } = useEmailCampaignDetailQuery(id);
  const { data: stats } = useEmailCampaignStatsQuery(id);
  const {
    sendCampaign,
    updateCampaign,
    sendTestEmail,
    validateCampaign,
    cloneCampaign,
    saveAsTemplate,
    createVariant,
    deleteVariant,
    selectWinner,
  } = useCommunicationMutations();

  // Tab state
  const [activeTab, setActiveTab] = useState<DetailTab>('details');

  // Edit state
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editSubject, setEditSubject] = useState('');
  const [editFromName, setEditFromName] = useState('');
  const [editPreviewText, setEditPreviewText] = useState('');
  const [editHtmlContent, setEditHtmlContent] = useState('');

  // Dialog state
  const [sendConfirmOpen, setSendConfirmOpen] = useState(false);
  const [sendTestOpen, setSendTestOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [addVariantOpen, setAddVariantOpen] = useState(false);

  // Send test state
  const [testEmail, setTestEmail] = useState('');

  // Schedule state
  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleTime, setScheduleTime] = useState('');
  const [scheduleTz, setScheduleTz] = useState('UTC');

  // Template state
  const [templateName, setTemplateName] = useState('');
  const [templateDesc, setTemplateDesc] = useState('');
  const [templateCategory, setTemplateCategory] = useState<EmailTemplateCategory>('general');

  // Variant form state
  const [variantLabel, setVariantLabel] = useState('');
  const [variantSubject, setVariantSubject] = useState('');
  const [variantContent, setVariantContent] = useState('');
  const [variantSplit, setVariantSplit] = useState('50');

  // Validation state
  const [validationResult, setValidationResult] = useState<EmailValidationResult | null>(null);

  // Recipients filters
  const [recipientPage, setRecipientPage] = useState(1);
  const [recipientStatusFilter, setRecipientStatusFilter] = useState<string>('all');
  const recipientFilters = useMemo(
    () => ({
      page: recipientPage,
      limit: 20,
      status: recipientStatusFilter === 'all' ? undefined : recipientStatusFilter,
    }),
    [recipientPage, recipientStatusFilter],
  );
  const { data: recipientsData, isLoading: recipientsLoading } = useCampaignRecipientsQuery(
    id,
    recipientFilters,
  );
  const { data: variants, isLoading: variantsLoading } = useEmailCampaignVariantsQuery(id);

  // ---------------------------------------------------------------------------
  // Handlers
  // ---------------------------------------------------------------------------

  const startEditing = useCallback(() => {
    if (!campaign) return;
    setEditName(campaign.name);
    setEditSubject(campaign.subject);
    setEditFromName(campaign.fromName || '');
    setEditPreviewText(campaign.previewText || '');
    setEditHtmlContent(campaign.htmlContent);
    setIsEditing(true);
  }, [campaign]);

  const cancelEditing = useCallback(() => setIsEditing(false), []);

  const handleSaveEdit = useCallback(async () => {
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
  }, [id, editName, editSubject, editFromName, editPreviewText, editHtmlContent, updateCampaign]);

  const handleSendConfirm = useCallback(async () => {
    setSendConfirmOpen(false);
    try {
      await sendCampaign.mutateAsync(id);
      toast.success('Campaign is being sent');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to send campaign');
    }
  }, [id, sendCampaign]);

  const handleSendTest = useCallback(async () => {
    if (!testEmail.trim()) {
      toast.error('Enter an email address');
      return;
    }
    try {
      await sendTestEmail.mutateAsync({ id, email: testEmail.trim() });
      toast.success(`Test email sent to ${testEmail.trim()}`);
      setSendTestOpen(false);
      setTestEmail('');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to send test email');
    }
  }, [id, testEmail, sendTestEmail]);

  const handleValidate = useCallback(async () => {
    try {
      const result = await validateCampaign.mutateAsync(id);
      setValidationResult(result);
    } catch (err: any) {
      toast.error(err?.message || 'Validation failed');
    }
  }, [id, validateCampaign]);

  const handleClone = useCallback(async () => {
    try {
      const cloned = await cloneCampaign.mutateAsync(id);
      toast.success('Campaign cloned');
      router.push(`/dashboard/communications/${cloned.id}`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to clone campaign');
    }
  }, [id, cloneCampaign, router]);

  const handleSchedule = useCallback(async () => {
    if (!scheduleDate || !scheduleTime) {
      toast.error('Date and time are required');
      return;
    }
    try {
      const scheduledAt = new Date(`${scheduleDate}T${scheduleTime}`).toISOString();
      await updateCampaign.mutateAsync({
        id,
        data: { scheduled_at: scheduledAt, schedule_timezone: scheduleTz },
      });
      toast.success('Campaign scheduled');
      setScheduleOpen(false);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to schedule campaign');
    }
  }, [id, scheduleDate, scheduleTime, scheduleTz, updateCampaign]);

  const handleSaveAsTemplate = useCallback(async () => {
    if (!templateName.trim()) {
      toast.error('Template name is required');
      return;
    }
    try {
      await saveAsTemplate.mutateAsync({
        id,
        data: {
          name: templateName.trim(),
          description: templateDesc.trim() || undefined,
          category: templateCategory,
        },
      });
      toast.success('Saved as template');
      setTemplateOpen(false);
      setTemplateName('');
      setTemplateDesc('');
      setTemplateCategory('general');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save as template');
    }
  }, [id, templateName, templateDesc, templateCategory, saveAsTemplate]);

  const handleAddVariant = useCallback(async () => {
    if (!variantLabel.trim() || !variantSubject.trim()) {
      toast.error('Label and subject are required');
      return;
    }
    const split = parseInt(variantSplit, 10);
    if (isNaN(split) || split < 1 || split > 100) {
      toast.error('Split % must be between 1 and 100');
      return;
    }
    try {
      await createVariant.mutateAsync({
        campaignId: id,
        data: {
          variant_label: variantLabel.trim(),
          subject: variantSubject.trim(),
          html_content: variantContent || '<p></p>',
          split_percent: split,
        },
      });
      toast.success('Variant added');
      setAddVariantOpen(false);
      setVariantLabel('');
      setVariantSubject('');
      setVariantContent('');
      setVariantSplit('50');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to add variant');
    }
  }, [id, variantLabel, variantSubject, variantContent, variantSplit, createVariant]);

  const handleDeleteVariant = useCallback(
    async (variantId: string) => {
      try {
        await deleteVariant.mutateAsync({ campaignId: id, variantId });
        toast.success('Variant deleted');
      } catch (err: any) {
        toast.error(err?.message || 'Failed to delete variant');
      }
    },
    [id, deleteVariant],
  );

  const handleSelectWinner = useCallback(
    async (variantId: string) => {
      try {
        await selectWinner.mutateAsync({ campaignId: id, variantId });
        toast.success('Winner selected');
      } catch (err: any) {
        toast.error(err?.message || 'Failed to select winner');
      }
    },
    [id, selectWinner],
  );

  // ---------------------------------------------------------------------------
  // Loading / not found states
  // ---------------------------------------------------------------------------

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 animate-pulse rounded bg-muted" />
        <div className="h-32 animate-pulse rounded-lg border bg-muted/30" />
        <div className="grid gap-3 sm:grid-cols-7">
          {Array.from({ length: 7 }).map((_, i) => (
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

  const tabs: { key: DetailTab; label: string; hidden?: boolean }[] = [
    { key: 'details', label: 'Details' },
    { key: 'preview', label: 'Preview' },
    { key: 'stats', label: 'Stats' },
    { key: 'recipients', label: 'Recipients' },
    { key: 'ab-variants', label: 'A/B Variants', hidden: !campaign.isAbTest },
  ];

  const visibleTabs = tabs.filter((t) => !t.hidden);

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* ------------------------------------------------------------------ */}
      {/* Header Actions Bar                                                  */}
      {/* ------------------------------------------------------------------ */}
      <motion.div variants={itemVariants} className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border/60 text-muted-foreground hover:bg-muted transition-colors"
            onClick={() => router.push('/dashboard/communications')}
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-[18px] font-semibold tracking-tight text-foreground">
                {campaign.name}
              </h1>
              <span
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium',
                  cfg.badge,
                )}
              >
                <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} />
                {cfg.label}
              </span>
            </div>
            <p className="truncate text-[13px] text-muted-foreground">{campaign.subject}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 flex-wrap justify-end">
          {isEditing ? (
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
                {updateCampaign.isPending ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="mr-1.5 h-3.5 w-3.5" />
                )}
                {updateCampaign.isPending ? 'Saving...' : 'Save'}
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSendTestOpen(true)}
                disabled={sendTestEmail.isPending}
              >
                <Mail className="mr-1.5 h-3.5 w-3.5" />
                Send Test
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleValidate}
                disabled={validateCampaign.isPending}
              >
                {validateCampaign.isPending ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
                )}
                Validate
              </Button>
              {canEdit && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setScheduleDate('');
                    setScheduleTime('');
                    setScheduleTz('UTC');
                    setScheduleOpen(true);
                  }}
                >
                  <CalendarClock className="mr-1.5 h-3.5 w-3.5" />
                  Schedule
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={handleClone}
                disabled={cloneCampaign.isPending}
              >
                {cloneCampaign.isPending ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Copy className="mr-1.5 h-3.5 w-3.5" />
                )}
                Clone
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setTemplateName(campaign.name);
                  setTemplateDesc('');
                  setTemplateCategory('general');
                  setTemplateOpen(true);
                }}
              >
                <FileText className="mr-1.5 h-3.5 w-3.5" />
                Save as Template
              </Button>
              {canEdit && (
                <Button variant="outline" size="sm" onClick={startEditing}>
                  <Pencil className="mr-1.5 h-3.5 w-3.5" />
                  Edit
                </Button>
              )}
              {canSend && (
                <Button
                  size="sm"
                  onClick={() => setSendConfirmOpen(true)}
                  disabled={sendCampaign.isPending}
                >
                  {sendCampaign.isPending ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  {sendCampaign.isPending ? 'Sending...' : 'Send Now'}
                </Button>
              )}
            </>
          )}
        </div>
      </motion.div>

      {/* ------------------------------------------------------------------ */}
      {/* Validation Panel (inline, collapsible)                              */}
      {/* ------------------------------------------------------------------ */}
      <AnimatePresence>
        {validationResult && (
          <ValidationPanel
            result={validationResult}
            onClose={() => setValidationResult(null)}
          />
        )}
      </AnimatePresence>

      {/* ------------------------------------------------------------------ */}
      {/* Tabs                                                                */}
      {/* ------------------------------------------------------------------ */}
      <motion.div variants={itemVariants}>
        <div className="flex gap-1 border-b border-border/60">
          {visibleTabs.map((tab) => (
            <button
              key={tab.key}
              className={cn(
                'px-3 py-2 text-[13px] font-medium transition-colors border-b-2 -mb-px',
                activeTab === tab.key
                  ? 'border-primary text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </motion.div>

      {/* ------------------------------------------------------------------ */}
      {/* Tab: Details                                                        */}
      {/* ------------------------------------------------------------------ */}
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
                <EmailEditor value={editHtmlContent} onChange={setEditHtmlContent} />
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-border/60 bg-card p-4 space-y-3">
              <div className="grid gap-4 sm:grid-cols-4 text-[12px]">
                <div>
                  <span className="text-muted-foreground">From</span>
                  <p className="font-medium text-foreground">
                    {campaign.fromName || '(default)'}
                  </p>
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
                {campaign.scheduledAt && (
                  <div>
                    <span className="text-muted-foreground">Scheduled</span>
                    <p className="font-medium text-foreground">
                      {formatDateTime(campaign.scheduledAt)}
                      {campaign.scheduleTimezone && (
                        <span className="text-muted-foreground ml-1">
                          ({campaign.scheduleTimezone})
                        </span>
                      )}
                    </p>
                  </div>
                )}
              </div>
              {campaign.previewText && (
                <div className="text-[12px]">
                  <span className="text-muted-foreground">Preview Text</span>
                  <p className="font-medium text-foreground">{campaign.previewText}</p>
                </div>
              )}
              {campaign.segmentId && (
                <div className="text-[12px]">
                  <span className="text-muted-foreground">Segment</span>
                  <p className="font-medium text-foreground font-mono text-[11px]">
                    {campaign.segmentId}
                  </p>
                </div>
              )}
            </div>
          )}
        </motion.div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Tab: Preview                                                        */}
      {/* ------------------------------------------------------------------ */}
      {activeTab === 'preview' && (
        <motion.div variants={itemVariants}>
          <EmailPreview html={campaign.htmlContent} />
        </motion.div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Tab: Stats                                                          */}
      {/* ------------------------------------------------------------------ */}
      {activeTab === 'stats' && (
        <motion.div variants={itemVariants}>
          {stats ? (
            <CampaignStatsDisplay stats={stats} />
          ) : (
            <div className="text-center py-12 text-muted-foreground text-[13px]">
              No stats available yet. Send the campaign to see metrics.
            </div>
          )}
        </motion.div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Tab: Recipients                                                     */}
      {/* ------------------------------------------------------------------ */}
      {activeTab === 'recipients' && (
        <motion.div variants={itemVariants} className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-semibold">Recipients</h2>
            <Select
              value={recipientStatusFilter}
              onValueChange={(val) => {
                setRecipientStatusFilter(val);
                setRecipientPage(1);
              }}
            >
              <SelectTrigger className="w-[160px] h-8 text-[12px]">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="sent">Sent</SelectItem>
                <SelectItem value="delivered">Delivered</SelectItem>
                <SelectItem value="opened">Opened</SelectItem>
                <SelectItem value="clicked">Clicked</SelectItem>
                <SelectItem value="bounced">Bounced</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
                <SelectItem value="unsubscribed">Unsubscribed</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {recipientsLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-12 animate-pulse rounded border bg-muted/30" />
              ))}
            </div>
          ) : !recipientsData?.data?.length ? (
            <div className="text-center py-12 text-muted-foreground text-[13px]">
              No recipients found.
            </div>
          ) : (
            <>
              <div className="rounded-lg border border-border/60 overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-[11px]">Name</TableHead>
                      <TableHead className="text-[11px]">Email</TableHead>
                      <TableHead className="text-[11px]">Status</TableHead>
                      <TableHead className="text-[11px]">Opened At</TableHead>
                      <TableHead className="text-[11px]">Clicked At</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recipientsData.data.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="text-[12px] font-medium">
                          {[r.firstName, r.lastName].filter(Boolean).join(' ') || '--'}
                        </TableCell>
                        <TableCell className="text-[12px] text-muted-foreground">
                          {r.email}
                        </TableCell>
                        <TableCell>
                          <span
                            className={cn(
                              'inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium capitalize',
                              RECIPIENT_STATUS_BADGE[r.status] ||
                                'bg-slate-100 text-slate-700',
                            )}
                          >
                            {r.status}
                          </span>
                        </TableCell>
                        <TableCell className="text-[12px] text-muted-foreground tabular-nums">
                          {r.openedAt ? formatDateTime(r.openedAt) : '--'}
                        </TableCell>
                        <TableCell className="text-[12px] text-muted-foreground tabular-nums">
                          {r.clickedAt ? formatDateTime(r.clickedAt) : '--'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              {recipientsData.pagination && (
                <div className="flex items-center justify-between text-[12px] text-muted-foreground">
                  <span>
                    Page {recipientsData.pagination.page ?? recipientPage} of{' '}
                    {recipientsData.pagination.totalPages ?? 1} ({recipientsData.pagination.total ?? recipientsData.data.length} total)
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 w-7 p-0"
                      disabled={recipientPage <= 1}
                      onClick={() => setRecipientPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 w-7 p-0"
                      disabled={
                        recipientPage >= (recipientsData.pagination.totalPages ?? 1)
                      }
                      onClick={() => setRecipientPage((p) => p + 1)}
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </motion.div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Tab: A/B Variants                                                   */}
      {/* ------------------------------------------------------------------ */}
      {activeTab === 'ab-variants' && campaign.isAbTest && (
        <motion.div variants={itemVariants} className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[14px] font-semibold">A/B Test Variants</h2>
            {canEdit && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setVariantLabel('');
                  setVariantSubject('');
                  setVariantContent('');
                  setVariantSplit('50');
                  setAddVariantOpen(true);
                }}
              >
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Add Variant
              </Button>
            )}
          </div>

          {variantsLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="h-32 animate-pulse rounded-lg border bg-muted/30" />
              ))}
            </div>
          ) : !variants?.length ? (
            <div className="text-center py-12 text-muted-foreground text-[13px]">
              No variants yet. Add a variant to begin A/B testing.
            </div>
          ) : (
            <div className="space-y-3">
              {variants.map((v) => (
                <div
                  key={v.id}
                  className={cn(
                    'rounded-lg border bg-card p-4 space-y-3',
                    v.isWinner
                      ? 'border-emerald-500/50 bg-emerald-50/30 dark:bg-emerald-950/20'
                      : 'border-border/60',
                  )}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FlaskConical className="h-4 w-4 text-muted-foreground" />
                      <span className="text-[13px] font-semibold">{v.variantLabel}</span>
                      <Badge variant="outline" className="text-[10px]">
                        {v.splitPercent}% split
                      </Badge>
                      {v.isWinner && (
                        <Badge className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-[10px]">
                          <Trophy className="mr-1 h-3 w-3" />
                          Winner
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {!v.isWinner && canEdit && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 text-[11px]"
                          onClick={() => handleSelectWinner(v.id)}
                          disabled={selectWinner.isPending}
                        >
                          <Trophy className="mr-1 h-3 w-3" />
                          Select Winner
                        </Button>
                      )}
                      {canEdit && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0 text-muted-foreground hover:text-red-600"
                          onClick={() => handleDeleteVariant(v.id)}
                          disabled={deleteVariant.isPending}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="text-[12px] text-muted-foreground">
                    <span className="font-medium text-foreground">Subject:</span> {v.subject}
                  </div>

                  <div className="grid grid-cols-4 gap-3">
                    <div className="rounded-md bg-muted/50 p-2.5 text-center">
                      <p className="text-[10px] text-muted-foreground">Sent</p>
                      <p className="text-[16px] font-bold tabular-nums">
                        {v.sentCount.toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-md bg-muted/50 p-2.5 text-center">
                      <p className="text-[10px] text-muted-foreground">Opens</p>
                      <p className="text-[16px] font-bold tabular-nums">
                        {v.openCount.toLocaleString()}
                      </p>
                      <p className="text-[10px] text-muted-foreground tabular-nums">
                        {v.sentCount > 0
                          ? ((v.openCount / v.sentCount) * 100).toFixed(1)
                          : '0.0'}
                        %
                      </p>
                    </div>
                    <div className="rounded-md bg-muted/50 p-2.5 text-center">
                      <p className="text-[10px] text-muted-foreground">Clicks</p>
                      <p className="text-[16px] font-bold tabular-nums">
                        {v.clickCount.toLocaleString()}
                      </p>
                      <p className="text-[10px] text-muted-foreground tabular-nums">
                        {v.sentCount > 0
                          ? ((v.clickCount / v.sentCount) * 100).toFixed(1)
                          : '0.0'}
                        %
                      </p>
                    </div>
                    <div className="rounded-md bg-muted/50 p-2.5 text-center">
                      <p className="text-[10px] text-muted-foreground">Bounces</p>
                      <p className="text-[16px] font-bold tabular-nums">
                        {v.bounceCount.toLocaleString()}
                      </p>
                      <p className="text-[10px] text-muted-foreground tabular-nums">
                        {v.sentCount > 0
                          ? ((v.bounceCount / v.sentCount) * 100).toFixed(1)
                          : '0.0'}
                        %
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      )}

      {/* ================================================================== */}
      {/* Dialogs                                                             */}
      {/* ================================================================== */}

      {/* Send Confirmation */}
      <AlertDialog open={sendConfirmOpen} onOpenChange={setSendConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Send Campaign</AlertDialogTitle>
            <AlertDialogDescription>
              This will send &ldquo;{campaign.name}&rdquo; to all recipients in the selected
              segment. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleSendConfirm}>Send Now</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Send Test Email */}
      <Dialog open={sendTestOpen} onOpenChange={setSendTestOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Send Test Email</DialogTitle>
            <DialogDescription>
              Send a preview of this campaign to a specific email address.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="testEmail" className="text-[12px] font-medium">
                Email Address
              </Label>
              <Input
                id="testEmail"
                type="email"
                placeholder="test@example.com"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendTest()}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSendTestOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSendTest} disabled={sendTestEmail.isPending}>
              {sendTestEmail.isPending ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="mr-1.5 h-3.5 w-3.5" />
              )}
              {sendTestEmail.isPending ? 'Sending...' : 'Send Test'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Schedule */}
      <Dialog open={scheduleOpen} onOpenChange={setScheduleOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Schedule Campaign</DialogTitle>
            <DialogDescription>
              Choose when to send this campaign.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="schedDate" className="text-[12px] font-medium">
                Date
              </Label>
              <Input
                id="schedDate"
                type="date"
                value={scheduleDate}
                onChange={(e) => setScheduleDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="schedTime" className="text-[12px] font-medium">
                Time
              </Label>
              <Input
                id="schedTime"
                type="time"
                value={scheduleTime}
                onChange={(e) => setScheduleTime(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[12px] font-medium">Timezone</Label>
              <Select value={scheduleTz} onValueChange={setScheduleTz}>
                <SelectTrigger className="h-9 text-[13px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIMEZONES.map((tz) => (
                    <SelectItem key={tz.value} value={tz.value}>
                      {tz.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setScheduleOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSchedule} disabled={updateCampaign.isPending}>
              {updateCampaign.isPending ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <CalendarClock className="mr-1.5 h-3.5 w-3.5" />
              )}
              {updateCampaign.isPending ? 'Scheduling...' : 'Schedule'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Save as Template */}
      <Dialog open={templateOpen} onOpenChange={setTemplateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Save as Template</DialogTitle>
            <DialogDescription>
              Save this campaign&apos;s content as a reusable template.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="tplName" className="text-[12px] font-medium">
                Template Name <span className="text-red-500">*</span>
              </Label>
              <Input
                id="tplName"
                placeholder="e.g. Monthly Newsletter"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tplDesc" className="text-[12px] font-medium">
                Description
              </Label>
              <Textarea
                id="tplDesc"
                placeholder="Optional description..."
                value={templateDesc}
                onChange={(e) => setTemplateDesc(e.target.value)}
                rows={3}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[12px] font-medium">Category</Label>
              <Select
                value={templateCategory}
                onValueChange={(val) => setTemplateCategory(val as EmailTemplateCategory)}
              >
                <SelectTrigger className="h-9 text-[13px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TEMPLATE_CATEGORIES.map((cat) => (
                    <SelectItem key={cat.value} value={cat.value}>
                      {cat.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTemplateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveAsTemplate} disabled={saveAsTemplate.isPending}>
              {saveAsTemplate.isPending ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileText className="mr-1.5 h-3.5 w-3.5" />
              )}
              {saveAsTemplate.isPending ? 'Saving...' : 'Save Template'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add A/B Variant */}
      <Dialog open={addVariantOpen} onOpenChange={setAddVariantOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add A/B Variant</DialogTitle>
            <DialogDescription>
              Create a new variant to test against the original.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="varLabel" className="text-[12px] font-medium">
                  Variant Label <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="varLabel"
                  placeholder="e.g. Variant B"
                  value={variantLabel}
                  onChange={(e) => setVariantLabel(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="varSplit" className="text-[12px] font-medium">
                  Split %
                </Label>
                <Input
                  id="varSplit"
                  type="number"
                  min="1"
                  max="100"
                  value={variantSplit}
                  onChange={(e) => setVariantSplit(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="varSubject" className="text-[12px] font-medium">
                Subject Line <span className="text-red-500">*</span>
              </Label>
              <Input
                id="varSubject"
                placeholder="Alternate subject line..."
                value={variantSubject}
                onChange={(e) => setVariantSubject(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[12px] font-medium">Email Content</Label>
              <EmailEditor value={variantContent} onChange={setVariantContent} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddVariantOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddVariant} disabled={createVariant.isPending}>
              {createVariant.isPending ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="mr-1.5 h-3.5 w-3.5" />
              )}
              {createVariant.isPending ? 'Adding...' : 'Add Variant'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
