'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Button, Input, Label } from '@dl/ui/components/ui';
import { ArrowLeft, Save, Send } from 'lucide-react';
import { EmailEditor } from '@/components/communications/EmailEditor';
import { toast } from 'sonner';
import { cn } from '@dl/ui/lib/utils';
import { containerVariants, itemVariants } from '@/lib/motion';
import { useCommunicationMutations, useSegmentListQuery } from '@dl/api';

export default function NewCampaignPage() {
  const router = useRouter();
  const { createCampaign, sendCampaign } = useCommunicationMutations();
  const { data: segments = [] } = useSegmentListQuery({});

  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [fromName, setFromName] = useState('');
  const [previewText, setPreviewText] = useState('');
  const [htmlContent, setHtmlContent] = useState('');
  const [segmentId, setSegmentId] = useState('');

  const isValid = name.trim() && subject.trim() && htmlContent.trim();

  const handleSaveDraft = async () => {
    if (!isValid) return;
    try {
      const campaign = await createCampaign.mutateAsync({
        name,
        subject,
        from_name: fromName || undefined,
        preview_text: previewText || undefined,
        html_content: htmlContent,
        text_content: undefined,
        segment_id: segmentId || undefined,
      });
      toast.success('Campaign saved as draft');
      router.push(`/dashboard/communications/${campaign.id}`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save campaign');
    }
  };

  const handleSendNow = async () => {
    if (!isValid) return;
    if (!segmentId) {
      toast.error('Please select a segment to send to');
      return;
    }
    try {
      const campaign = await createCampaign.mutateAsync({
        name,
        subject,
        from_name: fromName || undefined,
        preview_text: previewText || undefined,
        html_content: htmlContent,
        text_content: undefined,
        segment_id: segmentId,
      });
      await sendCampaign.mutateAsync(campaign.id);
      toast.success('Campaign is being sent');
      router.push(`/dashboard/communications/${campaign.id}`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to send campaign');
    }
  };

  return (
    <motion.div
      className="space-y-6 max-w-3xl mx-auto"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants} className="flex items-center gap-3">
        <button
          className="flex h-8 w-8 items-center justify-center rounded-md border border-border/60 text-muted-foreground hover:bg-muted transition-colors"
          onClick={() => router.push('/dashboard/communications')}
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
            New Email Campaign
          </h1>
          <p className="text-[13px] text-muted-foreground">
            Create and send an email to your contacts
          </p>
        </div>
      </motion.div>

      <motion.div variants={itemVariants} className="space-y-4">
        <div className="rounded-lg border border-border/60 bg-card p-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="name" className="text-[12px] font-medium">
                Campaign Name
              </Label>
              <Input
                id="name"
                placeholder="Monthly newsletter"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="subject" className="text-[12px] font-medium">
                Email Subject
              </Label>
              <Input
                id="subject"
                placeholder="Your monthly update from..."
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="fromName" className="text-[12px] font-medium">
                From Name (optional)
              </Label>
              <Input
                id="fromName"
                placeholder="Organization name"
                value={fromName}
                onChange={(e) => setFromName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="segment" className="text-[12px] font-medium">
                Segment
              </Label>
              <select
                id="segment"
                className={cn(
                  'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-[13px]',
                  'shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring'
                )}
                value={segmentId}
                onChange={(e) => setSegmentId(e.target.value)}
              >
                <option value="">Select a segment...</option>
                {segments.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="previewText" className="text-[12px] font-medium">
              Preview Text (optional)
            </Label>
            <Input
              id="previewText"
              placeholder="Brief preview shown in email clients..."
              value={previewText}
              onChange={(e) => setPreviewText(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label className="text-[12px] font-medium">Email Content</Label>
          <EmailEditor
            value={htmlContent}
            onChange={setHtmlContent}
            placeholder="Write your email content..."
          />
        </div>
      </motion.div>

      <motion.div variants={itemVariants} className="flex items-center gap-3">
        <Button
          variant="outline"
          size="sm"
          onClick={handleSaveDraft}
          disabled={!isValid || createCampaign.isPending}
        >
          <Save className="mr-1.5 h-3.5 w-3.5" />
          Save Draft
        </Button>
        <Button
          size="sm"
          onClick={handleSendNow}
          disabled={!isValid || !segmentId || createCampaign.isPending || sendCampaign.isPending}
        >
          <Send className="mr-1.5 h-3.5 w-3.5" />
          {sendCampaign.isPending ? 'Sending...' : 'Send Now'}
        </Button>
      </motion.div>
    </motion.div>
  );
}
