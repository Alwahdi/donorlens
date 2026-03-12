'use client';

import { useState } from 'react';
import { Play } from 'lucide-react';
import { Button } from '@dl/ui/components/ui';
import { cn } from '@dl/ui/lib/utils';
import { QUERY_TEMPLATES, TEMPLATE_CATEGORIES, type QueryTemplate } from './query-templates';

interface TemplateGridProps {
  onSelect: (template: QueryTemplate) => void;
}

export function TemplateGrid({ onSelect }: TemplateGridProps) {
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  const filtered = activeCategory
    ? QUERY_TEMPLATES.filter((t) => t.category === activeCategory)
    : QUERY_TEMPLATES;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => setActiveCategory(null)}
          className={cn(
            'rounded-full border px-3 py-1 text-[12px] transition-all',
            !activeCategory
              ? 'border-primary bg-primary/10 text-primary font-medium'
              : 'border-border/60 text-muted-foreground hover:border-border hover:text-foreground'
          )}
        >
          All
        </button>
        {TEMPLATE_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setActiveCategory(activeCategory === cat.id ? null : cat.id)}
            className={cn(
              'rounded-full border px-3 py-1 text-[12px] transition-all',
              activeCategory === cat.id
                ? 'border-primary bg-primary/10 text-primary font-medium'
                : 'border-border/60 text-muted-foreground hover:border-border hover:text-foreground'
            )}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((t) => {
          const cat = TEMPLATE_CATEGORIES.find((c) => c.id === t.category);
          return (
            <div
              key={t.id}
              className="group flex flex-col rounded-lg border border-border/60 bg-card p-3 transition-all hover:border-border hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={cn(
                        'text-[10px] font-medium uppercase tracking-wider',
                        cat?.color ?? 'text-muted-foreground'
                      )}
                    >
                      {cat?.label}
                    </span>
                    <span className="rounded bg-muted/50 px-1.5 py-0.5 text-[10px] text-muted-foreground">
                      {t.visualizationHint}
                    </span>
                  </div>
                  <h3 className="mt-1 text-[13px] font-medium text-foreground">{t.name}</h3>
                  <p className="mt-0.5 text-[12px] text-muted-foreground">{t.description}</p>
                </div>
              </div>
              <div className="mt-2 flex justify-end">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 text-[11px] px-2"
                  onClick={() => onSelect(t)}
                >
                  <Play className="mr-1 h-3 w-3" />
                  Run
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
