'use client';

import { useState } from 'react';
import { Button } from '@dl/ui/components/ui/button';
import {
  Trophy,
  Clock,
  Sparkles,
  Target,
  UserX,
  TrendingUp,
  Repeat,
  UserPlus,
  Layers,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import { useSegmentTemplateListQuery, useSegmentTemplateMutations } from '@dl/api';
import type { SegmentTemplate, SegmentTemplateCategory, RuleGroup } from '@dl/api';

const ICON_MAP: Record<string, LucideIcon> = {
  trophy: Trophy,
  clock: Clock,
  sparkles: Sparkles,
  target: Target,
  'user-x': UserX,
  'trending-up': TrendingUp,
  repeat: Repeat,
  'user-plus': UserPlus,
};

const CATEGORY_LABELS: Record<SegmentTemplateCategory, { label: string; color: string }> = {
  engagement: {
    label: 'Engagement',
    color: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  },
  retention: {
    label: 'Retention',
    color: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20',
  },
  acquisition: {
    label: 'Acquisition',
    color: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  loyalty: {
    label: 'Loyalty',
    color: 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20',
  },
  custom: {
    label: 'Custom',
    color: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
  },
};

const CATEGORY_TABS: { value: SegmentTemplateCategory | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'engagement', label: 'Engagement' },
  { value: 'retention', label: 'Retention' },
  { value: 'acquisition', label: 'Acquisition' },
  { value: 'loyalty', label: 'Loyalty' },
  { value: 'custom', label: 'Custom' },
];

interface SegmentTemplatePickerProps {
  onSelect: (template: { name: string; description: string | null; rules: RuleGroup }) => void;
}

export function SegmentTemplatePicker({ onSelect }: SegmentTemplatePickerProps) {
  const [activeCategory, setActiveCategory] = useState<SegmentTemplateCategory | 'all'>('all');
  const { data: templates, isLoading } = useSegmentTemplateListQuery();
  const { use } = useSegmentTemplateMutations();

  const filtered =
    activeCategory === 'all' ? templates : templates?.filter((t) => t.category === activeCategory);

  const handleSelect = (template: SegmentTemplate) => {
    use.mutate(template.id);
    const rules = typeof template.rules === 'string' ? JSON.parse(template.rules) : template.rules;
    onSelect({
      name: template.name,
      description: template.description,
      rules,
    });
  };

  return (
    <div className="space-y-3">
      {/* Category tabs */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1">
        {CATEGORY_TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => setActiveCategory(tab.value)}
            className={cn(
              'shrink-0 rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors',
              activeCategory === tab.value
                ? 'bg-foreground text-background'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Template grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-[88px] agent-shimmer rounded-lg border border-border/60" />
          ))}
        </div>
      ) : !filtered || filtered.length === 0 ? (
        <div className="flex items-center justify-center py-8 text-[12px] text-muted-foreground">
          No templates in this category
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {filtered.map((template) => {
            const Icon = ICON_MAP[template.icon ?? ''] ?? Layers;
            const cat =
              CATEGORY_LABELS[template.category as SegmentTemplateCategory] ??
              CATEGORY_LABELS.custom;

            return (
              <button
                key={template.id}
                type="button"
                onClick={() => handleSelect(template)}
                className={cn(
                  'group flex flex-col rounded-lg border border-border/60 bg-card p-3 text-left transition-all',
                  'hover:border-border hover:shadow-sm'
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-muted">
                    <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                  </div>
                  <span
                    className={cn(
                      'inline-flex items-center rounded border px-1.5 py-0.5 text-[9px] font-medium',
                      cat.color
                    )}
                  >
                    {cat.label}
                  </span>
                </div>
                <h4 className="mt-2 text-[12px] font-semibold text-foreground line-clamp-1">
                  {template.name}
                </h4>
                {template.description && (
                  <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground line-clamp-2">
                    {template.description}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
