'use client';

import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@dl/ui/components/ui/sheet';
import { Input } from '@dl/ui/components/ui';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import { Search, Inbox, Sparkles, FolderOpen } from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import type { EmailTemplate, EmailTemplateCategory } from '@dl/api';
import { STARTER_TEMPLATES, type StarterTemplate } from './email-templates';
import { EmailPreview } from '../EmailPreview';

const CATEGORY_BADGE: Record<string, string> = {
  general: 'bg-slate-500/10 text-slate-600 border-slate-500/20',
  newsletter: 'bg-blue-500/10 text-blue-700 border-blue-500/20',
  announcement: 'bg-amber-500/10 text-amber-700 border-amber-500/20',
  fundraising: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20',
  event: 'bg-purple-500/10 text-purple-700 border-purple-500/20',
  receipt: 'bg-teal-500/10 text-teal-700 border-teal-500/20',
  onboarding: 'bg-indigo-500/10 text-indigo-700 border-indigo-500/20',
  'follow-up': 'bg-rose-500/10 text-rose-700 border-rose-500/20',
};

const CATEGORIES: { value: EmailTemplateCategory | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'newsletter', label: 'Newsletter' },
  { value: 'fundraising', label: 'Fundraising' },
  { value: 'event', label: 'Event' },
  { value: 'announcement', label: 'Announcement' },
  { value: 'receipt', label: 'Receipt' },
  { value: 'onboarding', label: 'Onboarding' },
  { value: 'follow-up', label: 'Follow-up' },
  { value: 'general', label: 'General' },
];

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, '')
    .trim()
    .slice(0, 100);
}

interface TemplatePickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (template: Pick<EmailTemplate, 'htmlContent' | 'subject' | 'name'>) => void;
}

type Tab = 'starters' | 'custom';

export function TemplatePicker({ open, onOpenChange, onSelect }: TemplatePickerProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<EmailTemplateCategory | 'all'>('all');
  const [tab, setTab] = useState<Tab>('starters');
  const [previewing, setPreviewing] = useState<StarterTemplate | null>(null);

  const { data: customTemplates = [], isLoading } = useQuery<EmailTemplate[]>({
    queryKey: ['email-templates', 'list', { category: category === 'all' ? undefined : category }],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set('limit', '100');
      if (category !== 'all') params.set('category', category);
      const qs = params.toString();
      const { apiClient } = await import('@dl/api');
      return apiClient.get<EmailTemplate[]>(`/api/communications/templates${qs ? `?${qs}` : ''}`);
    },
    enabled: open && tab === 'custom',
    staleTime: 60_000,
  });

  const filteredStarters = useMemo(() => {
    let result = STARTER_TEMPLATES;
    if (category !== 'all') {
      result = result.filter((t) => t.category === category);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (t) => t.name.toLowerCase().includes(q) || t.description.toLowerCase().includes(q)
      );
    }
    return result;
  }, [category, search]);

  const filteredCustom = useMemo(() => {
    if (!search.trim()) return customTemplates;
    const q = search.toLowerCase();
    return customTemplates.filter(
      (t) => t.name.toLowerCase().includes(q) || (t.description ?? '').toLowerCase().includes(q)
    );
  }, [customTemplates, search]);

  const handleSelect = (template: Pick<EmailTemplate, 'htmlContent' | 'subject' | 'name'>) => {
    onSelect(template);
    onOpenChange(false);
    setPreviewing(null);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[480px] sm:max-w-[480px] p-0 flex flex-col">
        <SheetHeader className="px-4 pt-4 pb-0 border-b border-border/40">
          <SheetTitle className="text-[15px]">Choose a Template</SheetTitle>

          {/* Tabs */}
          <div className="flex gap-0 mt-2 -mb-px">
            <button
              type="button"
              className={cn(
                'flex items-center gap-1.5 px-3 py-2 text-[12px] font-medium border-b-2 transition-colors',
                tab === 'starters'
                  ? 'border-primary text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
              onClick={() => setTab('starters')}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Starter Templates
            </button>
            <button
              type="button"
              className={cn(
                'flex items-center gap-1.5 px-3 py-2 text-[12px] font-medium border-b-2 transition-colors',
                tab === 'custom'
                  ? 'border-primary text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
              onClick={() => setTab('custom')}
            >
              <FolderOpen className="h-3.5 w-3.5" />
              My Templates
            </button>
          </div>
        </SheetHeader>

        {/* Filters */}
        <div className="flex items-center gap-2 px-4 py-3 border-b border-border/40">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="h-8 pl-8 text-[13px]"
              placeholder="Search templates..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select
            value={category}
            onValueChange={(v) => setCategory(v as EmailTemplateCategory | 'all')}
          >
            <SelectTrigger className="h-8 w-[130px] text-[12px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CATEGORIES.map((cat) => (
                <SelectItem key={cat.value} value={cat.value} className="text-[12px]">
                  {cat.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Template preview */}
        {previewing && (
          <div className="border-b border-border/40">
            <div className="px-4 py-2 flex items-center justify-between bg-muted/20">
              <span className="text-[12px] font-medium text-muted-foreground">
                Preview: {previewing.name}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="text-[12px] font-medium text-muted-foreground hover:text-foreground"
                  onClick={() => setPreviewing(null)}
                >
                  Close
                </button>
                <button
                  type="button"
                  className="text-[12px] font-medium text-primary hover:underline"
                  onClick={() => handleSelect(previewing)}
                >
                  Use this template
                </button>
              </div>
            </div>
            <div className="max-h-[280px] overflow-y-auto">
              <EmailPreview
                html={previewing.htmlContent}
                subject={previewing.subject}
                showViewportToggle={false}
                className="rounded-none border-0"
              />
            </div>
          </div>
        )}

        {/* Template list */}
        <div className="flex-1 overflow-y-auto min-h-0 p-3 space-y-2">
          {tab === 'starters' ? (
            filteredStarters.length === 0 ? (
              <EmptyState message="No starter templates match your search" />
            ) : (
              filteredStarters.map((template) => (
                <StarterCard
                  key={template.id}
                  template={template}
                  onSelect={() => handleSelect(template)}
                  onPreview={() => setPreviewing(previewing?.id === template.id ? null : template)}
                  isPreviewing={previewing?.id === template.id}
                />
              ))
            )
          ) : isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-20 agent-shimmer rounded-lg border border-border/40" />
              ))}
            </div>
          ) : filteredCustom.length === 0 ? (
            <EmptyState message="No custom templates found" />
          ) : (
            filteredCustom.map((template) => (
              <CustomCard
                key={template.id}
                template={template}
                onSelect={() => handleSelect(template)}
              />
            ))
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
        <Inbox className="h-5 w-5 text-muted-foreground" />
      </div>
      <p className="text-[13px] text-muted-foreground">{message}</p>
    </div>
  );
}

function StarterCard({
  template,
  onSelect,
  onPreview,
  isPreviewing,
}: {
  template: StarterTemplate;
  onSelect: () => void;
  onPreview: () => void;
  isPreviewing: boolean;
}) {
  const badgeCls = CATEGORY_BADGE[template.category] ?? CATEGORY_BADGE.general;

  return (
    <div
      className={cn(
        'group rounded-lg border bg-card transition-colors',
        isPreviewing
          ? 'border-primary/50 bg-primary/5'
          : 'border-border/60 hover:bg-muted/30 hover:border-border'
      )}
    >
      <div className="p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-foreground truncate">{template.name}</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">{template.description}</p>
          </div>
          <span
            className={cn(
              'inline-flex shrink-0 items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium capitalize',
              badgeCls
            )}
          >
            {template.category.replace(/-/g, ' ')}
          </span>
        </div>

        {template.subject && (
          <p className="mt-2 text-[11px] text-muted-foreground truncate">
            <span className="font-medium">Subject:</span> {template.subject}
          </p>
        )}

        <div className="mt-2.5 flex items-center justify-end gap-2">
          <button
            type="button"
            className="h-7 px-3 rounded-md bg-primary text-primary-foreground text-[12px] font-medium hover:bg-primary/90 transition-colors"
            onClick={onSelect}
          >
            Use Template
          </button>
          <button
            type="button"
            className={cn(
              'h-7 px-3 rounded-md border text-[12px] font-medium transition-colors',
              isPreviewing
                ? 'border-primary/50 bg-primary/10 text-primary'
                : 'border-border/60 text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
            onClick={onPreview}
          >
            {isPreviewing ? 'Hide' : 'Preview'}
          </button>
        </div>
      </div>
    </div>
  );
}

function CustomCard({ template, onSelect }: { template: EmailTemplate; onSelect: () => void }) {
  const badgeCls = CATEGORY_BADGE[template.category] ?? CATEGORY_BADGE.general;

  return (
    <button
      type="button"
      className="w-full text-left rounded-lg border border-border/60 bg-card p-3 hover:bg-muted/30 hover:border-border transition-colors"
      onClick={onSelect}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-foreground truncate">{template.name}</p>
          {template.description && (
            <p className="mt-0.5 text-[11px] text-muted-foreground truncate">
              {template.description}
            </p>
          )}
        </div>
        <span
          className={cn(
            'inline-flex shrink-0 items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium capitalize',
            badgeCls
          )}
        >
          {template.category.replace(/-/g, ' ')}
        </span>
      </div>
      {template.htmlContent && (
        <p className="mt-1.5 text-[11px] text-muted-foreground line-clamp-2">
          {stripHtml(template.htmlContent) || 'No preview'}
        </p>
      )}
    </button>
  );
}
