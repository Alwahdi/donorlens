'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Input } from '@dl/ui/components/ui';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@dl/ui/components/ui/dialog';
import { ArrowLeft, Save, Send, FlaskConical, LayoutTemplate, Pencil, Check } from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';

interface ComposeTopBarProps {
  campaignName: string;
  onCampaignNameChange: (name: string) => void;
  onSaveDraft: () => void;
  onSendNow: () => void;
  onTestSend: (email: string) => void;
  onOpenTemplates: () => void;
  isSaving: boolean;
  isSending: boolean;
  canSend: boolean;
  canSave: boolean;
}

export function ComposeTopBar({
  campaignName,
  onCampaignNameChange,
  onSaveDraft,
  onSendNow,
  onTestSend,
  onOpenTemplates,
  isSaving,
  isSending,
  canSend,
  canSave,
}: ComposeTopBarProps) {
  const router = useRouter();
  const [isEditingName, setIsEditingName] = useState(false);
  const [testDialogOpen, setTestDialogOpen] = useState(false);
  const [testEmail, setTestEmail] = useState('');

  const handleTestSend = () => {
    if (!testEmail.trim()) return;
    onTestSend(testEmail.trim());
    setTestDialogOpen(false);
    setTestEmail('');
  };

  return (
    <>
      <div className="flex items-center justify-between border-b border-border/60 bg-card/80 px-3 py-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <button
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted/60 transition-colors"
            onClick={() => router.push('/dashboard/communications')}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>

          {isEditingName ? (
            <div className="flex items-center gap-1">
              <Input
                className="h-7 w-56 text-[13px] font-semibold"
                value={campaignName}
                onChange={(e) => onCampaignNameChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setIsEditingName(false);
                }}
                autoFocus
              />
              <button
                className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:bg-muted/60"
                onClick={() => setIsEditingName(false)}
              >
                <Check className="h-3 w-3" />
              </button>
            </div>
          ) : (
            <button
              className="group flex items-center gap-1 min-w-0"
              onClick={() => setIsEditingName(true)}
            >
              <h1 className="text-[13px] font-semibold text-foreground truncate">
                {campaignName || 'Untitled Campaign'}
              </h1>
              <Pencil className="h-2.5 w-2.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-[11px] px-2"
            onClick={onOpenTemplates}
          >
            <LayoutTemplate className="mr-1 h-3 w-3" />
            Templates
          </Button>

          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-[11px] px-2"
            onClick={() => setTestDialogOpen(true)}
            disabled={!canSave}
          >
            <FlaskConical className="mr-1 h-3 w-3" />
            Test
          </Button>

          <div className="h-3.5 w-px bg-border/60 mx-0.5" />

          <Button
            variant="outline"
            size="sm"
            className="h-7 text-[11px] px-2.5"
            onClick={onSaveDraft}
            disabled={!canSave || isSaving}
          >
            <Save className="mr-1 h-3 w-3" />
            {isSaving ? 'Saving...' : 'Save Draft'}
          </Button>

          <Button
            size="sm"
            className="h-7 text-[11px] px-2.5"
            onClick={onSendNow}
            disabled={!canSend || isSending}
          >
            <Send className="mr-1 h-3 w-3" />
            {isSending ? 'Sending...' : 'Send Now'}
          </Button>
        </div>
      </div>

      <Dialog open={testDialogOpen} onOpenChange={setTestDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-[15px]">Send Test Email</DialogTitle>
          </DialogHeader>
          <div className="space-y-1.5 py-2">
            <label className="text-[12px] font-medium text-muted-foreground">Recipient email</label>
            <Input
              className="h-9 text-[13px]"
              placeholder="test@example.com"
              type="email"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleTestSend()}
              autoFocus
            />
            <p className="text-[11px] text-muted-foreground">
              The campaign will be auto-saved as a draft before sending the test.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setTestDialogOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleTestSend} disabled={!testEmail.trim()}>
              <Send className="mr-1.5 h-3.5 w-3.5" />
              Send Test
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
