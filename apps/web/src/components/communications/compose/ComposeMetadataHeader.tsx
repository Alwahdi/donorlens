'use client';

import { useState, useMemo } from 'react';
import { Input } from '@dl/ui/components/ui';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import { ChevronDown, ChevronUp, Users, User, Mail, X } from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import { ContentAssistButton } from '@/components/content-assist';

interface Segment {
  id: string;
  name: string;
}

interface Contact {
  id: string;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
}

type RecipientMode = 'segment' | 'contacts';

interface ComposeMetadataHeaderProps {
  subject: string;
  onSubjectChange: (value: string) => void;
  fromName: string;
  onFromNameChange: (value: string) => void;
  previewText: string;
  onPreviewTextChange: (value: string) => void;
  recipientMode: RecipientMode;
  onRecipientModeChange: (mode: RecipientMode) => void;
  segmentId: string;
  onSegmentIdChange: (value: string) => void;
  segments: Segment[];
  contactIds: string[];
  onContactIdsChange: (ids: string[]) => void;
  contacts: Contact[];
}

function contactLabel(c: Contact): string {
  const name = [c.firstName, c.lastName].filter(Boolean).join(' ');
  return name || c.email || 'Unknown';
}

export function ComposeMetadataHeader({
  subject,
  onSubjectChange,
  fromName,
  onFromNameChange,
  previewText,
  onPreviewTextChange,
  recipientMode,
  onRecipientModeChange,
  segmentId,
  onSegmentIdChange,
  segments,
  contactIds,
  onContactIdsChange,
  contacts,
}: ComposeMetadataHeaderProps) {
  const [expanded, setExpanded] = useState(false);
  const [contactSearch, setContactSearch] = useState('');

  const subjectLength = subject.length;
  const subjectWarning = subjectLength > 60;

  const selectedContacts = useMemo(
    () => contacts.filter((c) => contactIds.includes(c.id)),
    [contacts, contactIds]
  );

  const filteredContacts = useMemo(() => {
    if (!contactSearch.trim()) return [];
    const q = contactSearch.toLowerCase();
    return contacts
      .filter((c) => !contactIds.includes(c.id))
      .filter(
        (c) =>
          c.email?.toLowerCase().includes(q) ||
          c.firstName?.toLowerCase().includes(q) ||
          c.lastName?.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [contacts, contactIds, contactSearch]);

  const addContact = (id: string) => {
    onContactIdsChange([...contactIds, id]);
    setContactSearch('');
  };

  const removeContact = (id: string) => {
    onContactIdsChange(contactIds.filter((cid) => cid !== id));
  };

  return (
    <div className="border-b border-border/60 bg-card/80 shrink-0">
      {/* To row */}
      <div className="flex items-start gap-2 px-3 py-1.5">
        <div className="flex items-center gap-1.5 shrink-0 w-16 pt-1">
          {recipientMode === 'segment' ? (
            <Users className="h-3 w-3 text-muted-foreground" />
          ) : (
            <User className="h-3 w-3 text-muted-foreground" />
          )}
          <span className="text-[11px] font-medium text-muted-foreground">To</span>
        </div>

        <div className="flex-1 flex flex-wrap items-center gap-1.5 min-h-[28px]">
          {/* Mode toggle */}
          <div className="flex items-center rounded bg-muted/30 p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => onRecipientModeChange('segment')}
              className={cn(
                'px-2 py-0.5 rounded text-[10px] font-medium transition-colors',
                recipientMode === 'segment'
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Segment
            </button>
            <button
              type="button"
              onClick={() => onRecipientModeChange('contacts')}
              className={cn(
                'px-2 py-0.5 rounded text-[10px] font-medium transition-colors',
                recipientMode === 'contacts'
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Contacts
            </button>
          </div>

          {recipientMode === 'segment' ? (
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
          ) : (
            <>
              {/* Selected contact chips */}
              {selectedContacts.map((c) => (
                <span
                  key={c.id}
                  className="inline-flex items-center gap-1 rounded-md bg-primary/10 text-primary px-2 py-0.5 text-[11px] font-medium"
                >
                  {contactLabel(c)}
                  {c.email && (
                    <span className="text-primary/60 font-normal">&lt;{c.email}&gt;</span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeContact(c.id)}
                    className="hover:text-destructive transition-colors ml-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}

              {/* Search input */}
              <div className="relative flex-1 min-w-[140px]">
                <Input
                  className="h-7 border-0 bg-transparent px-0 text-[12px] shadow-none focus-visible:ring-0"
                  placeholder={
                    contactIds.length ? 'Add more...' : 'Search contacts by name or email...'
                  }
                  value={contactSearch}
                  onChange={(e) => setContactSearch(e.target.value)}
                />
                {filteredContacts.length > 0 && (
                  <div className="absolute top-full left-0 z-50 mt-1 w-[280px] rounded-lg border bg-popover p-1 shadow-lg">
                    {filteredContacts.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => addContact(c.id)}
                        className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12px] hover:bg-muted/60 transition-colors"
                      >
                        <span className="font-medium">{contactLabel(c)}</span>
                        {c.email && (
                          <span className="text-muted-foreground truncate">{c.email}</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Subject row */}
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
