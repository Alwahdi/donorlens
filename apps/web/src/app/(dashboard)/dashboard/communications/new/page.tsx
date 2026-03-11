'use client';

import { useState, useCallback, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { useCommunicationMutations, useSegmentListQuery, useDonorListQuery } from '@dl/api';
import type { EmailTemplate } from '@dl/api';
import { Columns2, Eye, Pencil } from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import { ComposeTopBar } from '@/components/communications/compose/ComposeTopBar';
import { ComposeMetadataHeader } from '@/components/communications/compose/ComposeMetadataHeader';
import { TemplatePicker } from '@/components/communications/compose/TemplatePicker';
import { STARTER_TEMPLATES } from '@/components/communications/compose/email-templates';
import { EmailEditor } from '@/components/communications/EmailEditor';
import { EmailPreview } from '@/components/communications/EmailPreview';
import { ContentAssistButton } from '@/components/content-assist';

type TemplateSelection = Pick<EmailTemplate, 'htmlContent' | 'subject' | 'name'>;
type ViewMode = 'split' | 'editor' | 'preview';
type RecipientMode = 'segment' | 'contacts';

export default function NewCampaignPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { createCampaign, sendCampaign, sendTestEmail } = useCommunicationMutations();
  const { data: segments = [] } = useSegmentListQuery({});
  const { data: allContacts = [] } = useDonorListQuery({ limit: 100 });

  const [name, setName] = useState('Untitled Campaign');
  const [subject, setSubject] = useState('');
  const [fromName, setFromName] = useState('');
  const [previewText, setPreviewText] = useState('');
  const [segmentId, setSegmentId] = useState('');
  const [contactIds, setContactIds] = useState<string[]>([]);
  const [recipientMode, setRecipientMode] = useState<RecipientMode>('segment');
  const [htmlContent, setHtmlContent] = useState('');
  const [templatePickerOpen, setTemplatePickerOpen] = useState(false);
  const [savedCampaignId, setSavedCampaignId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('editor');

  // Pre-fill from query params (starter template or donor compose)
  useEffect(() => {
    const starterId = searchParams.get('starter');
    if (starterId) {
      const starter = STARTER_TEMPLATES.find((t) => t.id === starterId);
      if (starter) {
        if (starter.subject) setSubject(starter.subject);
        setName(starter.name);
        setHtmlContent(starter.htmlContent);
      }
    }

    // Pre-fill when composing to specific contacts
    const contactId = searchParams.get('contactId');
    const contactIdsParam = searchParams.get('contactIds');
    const toName = searchParams.get('toName');
    const toEmail = searchParams.get('to');

    if (contactId) {
      setRecipientMode('contacts');
      setContactIds([contactId]);
      setName(`Email to ${toName || toEmail || 'Contact'}`);
      if (toName) setSubject(`Hi ${toName.split(' ')[0]}`);
      if (toName && !htmlContent) {
        setHtmlContent(`<p>Hi ${toName.split(' ')[0]},</p><p></p>`);
      }
    } else if (contactIdsParam) {
      setRecipientMode('contacts');
      setContactIds(contactIdsParam.split(',').filter(Boolean));
      setName('Email to Selected Donors');
    }
  }, [searchParams]);

  const hasRecipients = recipientMode === 'segment' ? !!segmentId : contactIds.length > 0;

  const buildPayload = () => ({
    name,
    subject: subject || '(No subject)',
    from_name: fromName || undefined,
    preview_text: previewText || undefined,
    html_content: htmlContent || '<p></p>',
    text_content: undefined,
    ...(recipientMode === 'segment'
      ? { segment_id: segmentId || undefined }
      : { contact_ids: contactIds.length > 0 ? contactIds : undefined }),
  });

  const saveDraft = useCallback(async () => {
    if (!name.trim()) return null;
    try {
      const campaign = await createCampaign.mutateAsync(buildPayload());
      setSavedCampaignId(campaign.id);
      return campaign;
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save campaign');
      return null;
    }
  }, [
    name,
    subject,
    fromName,
    previewText,
    segmentId,
    contactIds,
    recipientMode,
    htmlContent,
    createCampaign,
  ]);

  const handleSaveDraft = async () => {
    const campaign = await saveDraft();
    if (campaign) {
      toast.success('Campaign saved as draft');
      router.push(`/dashboard/communications/${campaign.id}`);
    }
  };

  const handleSendNow = async () => {
    if (!name.trim() || !subject.trim() || !htmlContent.trim() || !hasRecipients) return;
    try {
      const campaign = await createCampaign.mutateAsync(buildPayload());
      await sendCampaign.mutateAsync(campaign.id);
      toast.success('Campaign is being sent');
      router.push(`/dashboard/communications/${campaign.id}`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to send campaign');
    }
  };

  const handleTestSend = async (email: string) => {
    try {
      let campaignId = savedCampaignId;
      if (!campaignId) {
        const campaign = await saveDraft();
        if (!campaign) return;
        campaignId = campaign.id;
        toast.info('Draft auto-saved');
      }
      await sendTestEmail.mutateAsync({ id: campaignId, email });
      toast.success(`Test email sent to ${email}`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to send test email');
    }
  };

  const handleTemplateSelect = (template: TemplateSelection) => {
    if (template.subject) setSubject(template.subject);
    if (template.htmlContent) setHtmlContent(template.htmlContent);
    toast.success(`Template "${template.name}" applied`);
  };

  const canSaveDraft = !!name.trim();
  const canSend = !!(name.trim() && subject.trim() && hasRecipients && htmlContent.trim());

  return (
    <div className="flex flex-col h-[calc(100vh-5.25rem)] -mx-5 -mt-5 -mb-5 lg:-mx-7 w-[calc(100%+2.5rem)] lg:w-[calc(100%+3.5rem)]">
      <ComposeTopBar
        campaignName={name}
        onCampaignNameChange={setName}
        onSaveDraft={handleSaveDraft}
        onSendNow={handleSendNow}
        onTestSend={handleTestSend}
        onOpenTemplates={() => setTemplatePickerOpen(true)}
        isSaving={createCampaign.isPending}
        isSending={sendCampaign.isPending}
        canSave={canSaveDraft}
        canSend={canSend}
      />

      <ComposeMetadataHeader
        subject={subject}
        onSubjectChange={setSubject}
        fromName={fromName}
        onFromNameChange={setFromName}
        previewText={previewText}
        onPreviewTextChange={setPreviewText}
        recipientMode={recipientMode}
        onRecipientModeChange={setRecipientMode}
        segmentId={segmentId}
        onSegmentIdChange={setSegmentId}
        segments={segments}
        contactIds={contactIds}
        onContactIdsChange={setContactIds}
        contacts={allContacts}
      />

      {/* View mode tabs */}
      <div className="flex items-center justify-between border-b border-border/40 bg-card/60 px-3 py-1 shrink-0">
        <div className="flex items-center gap-0.5 rounded-md bg-muted/30 p-0.5">
          <ViewModeButton
            active={viewMode === 'editor'}
            onClick={() => setViewMode('editor')}
            icon={<Pencil className="h-3 w-3" />}
            label="Editor"
          />
          <ViewModeButton
            active={viewMode === 'split'}
            onClick={() => setViewMode('split')}
            icon={<Columns2 className="h-3 w-3" />}
            label="Split"
          />
          <ViewModeButton
            active={viewMode === 'preview'}
            onClick={() => setViewMode('preview')}
            icon={<Eye className="h-3 w-3" />}
            label="Preview"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <ContentAssistButton
            recipeId="email-body"
            context={{ campaignName: name || 'Campaign', subject, orgName: fromName }}
            onAccept={setHtmlContent}
            disabled={!name && !subject}
          />
          <span className="text-[10px] text-muted-foreground tabular-nums">
            {htmlContent.length > 0
              ? `${Math.ceil(
                  htmlContent
                    .replace(/<[^>]*>/g, '')
                    .split(/\s+/)
                    .filter(Boolean).length / 200
                )} min read`
              : 'Empty'}
          </span>
        </div>
      </div>

      {/* Editor + Preview area */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {viewMode !== 'preview' && (
          <div
            className={cn(
              'flex flex-col min-h-0 overflow-hidden',
              viewMode === 'split' ? 'w-1/2 border-r border-border/30' : 'w-full'
            )}
          >
            <EmailEditor
              value={htmlContent}
              onChange={setHtmlContent}
              placeholder="Write your email content... press / for commands"
              className="flex-1 min-h-0 !rounded-none !border-0 !ring-0"
              showStatusBar
              showBubbleMenu
              showPreviewToggle={false}
              minHeight="100%"
            />
          </div>
        )}

        {viewMode !== 'editor' && (
          <div
            className={cn(
              'flex flex-col min-h-0 overflow-hidden',
              viewMode === 'split' ? 'w-1/2' : 'w-full'
            )}
          >
            <EmailPreview
              html={htmlContent}
              subject={subject || undefined}
              fromName={fromName || undefined}
              previewText={previewText || undefined}
              className="flex-1 min-h-0"
              showViewportToggle
            />
          </div>
        )}
      </div>

      <TemplatePicker
        open={templatePickerOpen}
        onOpenChange={setTemplatePickerOpen}
        onSelect={handleTemplateSelect}
      />
    </div>
  );
}

function ViewModeButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium transition-all',
        active ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
      )}
    >
      {icon}
      {label}
    </button>
  );
}
