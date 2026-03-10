'use client';

import { useState } from 'react';
import { Input, Label } from '@dl/ui/components/ui';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import { ChevronDown, ChevronUp, Users, Mail } from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import { ContentAssistButton } from '@/components/content-assist';

interface Segment {
  id: string;
  name: string;
}

interface ComposeMetadataHeaderProps {
  subject: string;
  onSubjectChange: (value: string) => void;
  fromName: string;
  onFromNameChange: (value: string) => void;
  previewText: string;
  onPreviewTextChange: (value: string) => void;
  segmentId: string;
  onSegmentIdChange: (value: string) => void;
  segments: Segment[];
}

export function ComposeMetadataHeader({
  subject,
  onSubjectChange,
  fromName,
  onFromNameChange,
  previewText,
  onPreviewTextChange,
  segmentId,
  onSegmentIdChange,
  segments,
}: ComposeMetadataHeaderProps) {
  const [expanded, setExpanded] = useState(false);

  const subjectLength = subject.length;
  const subjectWarning = subjectLength > 60;

  return (
    <div className="border-b border-border/60 bg-card/80 shrink-0">
      {/* Primary row: To + Subject */}
      <div className="flex items-center gap-2 px-3 py-1.5">
        <div className="flex items-center gap-1.5 shrink-0 w-16">
          <Users className="h-3 w-3 text-muted-foreground" />
          <span className="text-[11px] font-medium text-muted-foreground">To</span>
        </div>
        <Select value={segmentId} onValueChange={onSegmentIdChange}>
          <SelectTrigger className="h-7 w-[200px] text-[12px] border-0 bg-muted/30 hover:bg-muted/50 rounded">
            <SelectValue placeholder="Select a segment..." />
          </SelectTrigger>
          <SelectContent>
            {segments.map((s) => (
              <SelectItem key={s.id} value={s.id} className="text-[12px]">
                {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-center gap-2 border-t border-border/30 px-3 py-1.5">
        <div className="flex items-center gap-1.5 shrink-0 w-16">
          <Mail className="h-3 w-3 text-muted-foreground" />
          <span className="text-[11px] font-medium text-muted-foreground">Subject</span>
        </div>
        <div className="flex-1 relative">
          <Input
            className="h-7 border-0 bg-transparent px-0 text-[13px] font-medium shadow-none focus-visible:ring-0"
            placeholder="Write a compelling subject line..."
            value={subject}
            onChange={(e) => onSubjectChange(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <ContentAssistButton
            recipeId="email-subject"
            context={{ campaignName: subject || 'Campaign', orgName: fromName }}
            onAccept={onSubjectChange}
            disabled={!subject && !fromName}
          />
          <span
            className={cn(
              'text-[10px] tabular-nums',
              subjectWarning ? 'text-amber-500' : 'text-muted-foreground'
            )}
          >
            {subjectLength}/60
          </span>
          <button
            type="button"
            className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:bg-muted/60 transition-colors"
            onClick={() => setExpanded(!expanded)}
            title={expanded ? 'Collapse' : 'Show more fields'}
          >
            {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>
        </div>
      </div>

      {/* Expanded fields */}
      {expanded && (
        <div className="border-t border-border/30 px-3 py-1.5 space-y-1.5">
          <div className="flex items-center gap-2">
            <div className="shrink-0 w-16">
              <span className="text-[11px] font-medium text-muted-foreground">From</span>
            </div>
            <Input
              className="h-7 flex-1 border-0 bg-muted/30 text-[12px] shadow-none rounded"
              placeholder="Organization name"
              value={fromName}
              onChange={(e) => onFromNameChange(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <div className="shrink-0 w-16">
              <span className="text-[11px] font-medium text-muted-foreground">Preview</span>
            </div>
            <div className="flex-1 relative">
              <Input
                className="h-7 border-0 bg-muted/30 text-[12px] shadow-none rounded pr-8"
                placeholder="Preview text shown in inbox..."
                value={previewText}
                onChange={(e) => onPreviewTextChange(e.target.value)}
                maxLength={150}
              />
              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground tabular-nums">
                {previewText.length}/150
              </span>
            </div>
            <ContentAssistButton
              recipeId="email-preview"
              context={{ subject, orgName: fromName }}
              onAccept={onPreviewTextChange}
              disabled={!subject}
            />
          </div>
        </div>
      )}
    </div>
  );
}
