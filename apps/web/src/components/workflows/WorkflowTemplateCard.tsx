'use client';

import { Button } from '@dl/ui/components/ui';
import { cn } from '@dl/ui/lib/utils';
import { Zap, Clock, Mail, ListChecks } from 'lucide-react';
import type { WorkflowTemplate } from '@dl/api';

const TRIGGER_ICONS: Record<string, React.ElementType> = {
  event: Zap,
  schedule: Clock,
  segment_enter: ListChecks,
  manual: Mail,
};

const TRIGGER_LABELS: Record<string, string> = {
  event: 'Event-based',
  schedule: 'Scheduled',
  segment_enter: 'Segment Entry',
  manual: 'Manual',
};

const CATEGORY_COLORS: Record<string, string> = {
  engagement: 'bg-violet-500/10 text-violet-700 dark:text-violet-400 border-violet-500/20',
  retention: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  stewardship: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  events: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20',
};

interface WorkflowTemplateCardProps {
  template: WorkflowTemplate;
  onUseTemplate: (template: WorkflowTemplate) => void;
}

export function WorkflowTemplateCard({ template, onUseTemplate }: WorkflowTemplateCardProps) {
  const TriggerIcon = TRIGGER_ICONS[template.triggerType] ?? Zap;
  const categoryCls = CATEGORY_COLORS[template.category] ?? CATEGORY_COLORS.engagement;

  return (
    <div className="group rounded-lg border border-border/60 bg-card p-4 transition-all hover:border-border hover:shadow-sm">
      <div className="flex items-start justify-between mb-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10">
          <TriggerIcon className="h-4 w-4 text-primary" />
        </div>
        <span
          className={cn(
            'inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium capitalize',
            categoryCls
          )}
        >
          {template.category}
        </span>
      </div>

      <h3 className="text-[14px] font-semibold text-foreground leading-tight mb-1">
        {template.name}
      </h3>
      <p className="text-[12px] text-muted-foreground leading-relaxed mb-3">
        {template.description}
      </p>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <TriggerIcon className="h-3 w-3" />
            {TRIGGER_LABELS[template.triggerType]}
          </span>
          <span>{template.steps.length} steps</span>
        </div>
        <Button
          size="sm"
          variant="outline"
          className="h-7 text-[11px]"
          onClick={() => onUseTemplate(template)}
        >
          Use Template
        </Button>
      </div>
    </div>
  );
}
