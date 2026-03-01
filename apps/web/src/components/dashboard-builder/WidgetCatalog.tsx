'use client';

import { useState } from 'react';
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@dl/ui/components/ui/sheet';
import { Button } from '@dl/ui/components/ui/button';
import { Plus } from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import { WIDGET_CATALOG } from './lib/widget-registry';
import { useDashboardBuilder } from './contexts/DashboardBuilderContext';
import type { WidgetCategory } from '@dl/api';

const CATEGORIES: { key: WidgetCategory | 'all'; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'kpi', label: 'KPIs' },
  { key: 'chart', label: 'Charts' },
  { key: 'list', label: 'Lists' },
  { key: 'ai', label: 'AI' },
  { key: 'action', label: 'Actions' },
];

export function WidgetCatalog() {
  const { addWidget, widgets } = useDashboardBuilder();
  const [filter, setFilter] = useState<WidgetCategory | 'all'>('all');
  const [open, setOpen] = useState(false);

  const filtered =
    filter === 'all'
      ? WIDGET_CATALOG
      : WIDGET_CATALOG.filter((w) => w.category === filter);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5">
          <Plus className="h-4 w-4" />
          Add Widget
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-80 sm:w-96">
        <SheetHeader>
          <SheetTitle>Widget Catalog</SheetTitle>
          <SheetDescription>
            {widgets.length}/30 widgets used. Click a widget to add it.
          </SheetDescription>
        </SheetHeader>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.key}
              onClick={() => setFilter(cat.key)}
              className={cn(
                'rounded-full px-3 py-1 text-xs font-medium transition-colors',
                filter === cat.key
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground hover:bg-muted/80'
              )}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="mt-4 space-y-2 overflow-y-auto max-h-[calc(100vh-12rem)]">
          {filtered.map((entry) => {
            const alreadyAdded = widgets.some((w) => w.type === entry.type);
            return (
              <button
                key={entry.type}
                onClick={() => {
                  addWidget(entry.type);
                  setOpen(false);
                }}
                disabled={widgets.length >= 30}
                className={cn(
                  'w-full flex items-start gap-3 rounded-lg border p-3 text-left transition-all',
                  'border-border/70 hover:border-border hover:bg-muted/30',
                  alreadyAdded && 'opacity-60'
                )}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium">{entry.label}</p>
                    {alreadyAdded && (
                      <span className="text-[10px] bg-muted rounded px-1.5 py-0.5 text-muted-foreground">
                        Added
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">{entry.description}</p>
                  <p className="text-[10px] text-muted-foreground/60 mt-1">
                    {entry.defaultW}x{entry.defaultH} grid cells
                  </p>
                </div>
                <Plus className="h-4 w-4 shrink-0 text-muted-foreground mt-0.5" />
              </button>
            );
          })}
        </div>
      </SheetContent>
    </Sheet>
  );
}
