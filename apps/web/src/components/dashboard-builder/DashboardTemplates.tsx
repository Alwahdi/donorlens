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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@dl/ui/components/ui/dialog';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import { Textarea } from '@dl/ui/components/ui/textarea';
import { Badge } from '@dl/ui/components/ui/badge';
import {
  LayoutTemplate,
  Save,
  Trash2,
  Loader2,
  BarChart3,
  DollarSign,
  CalendarDays,
  Sparkles,
  Grid3x3,
  Check,
} from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import { toast } from 'sonner';
import {
  useDashboardTemplatesQuery,
  useDashboardLayoutMutations,
} from '@dl/api';
import type { DashboardTemplate } from '@dl/api';
import { useDashboardBuilder } from './contexts/DashboardBuilderContext';

const CATEGORY_CONFIG: Record<
  DashboardTemplate['category'],
  { label: string; icon: React.ElementType; cls: string }
> = {
  general: { label: 'General', icon: Grid3x3, cls: 'text-slate-600 bg-slate-500/10 border-slate-500/20' },
  fundraising: { label: 'Fundraising', icon: DollarSign, cls: 'text-emerald-600 bg-emerald-500/10 border-emerald-500/20' },
  events: { label: 'Events', icon: CalendarDays, cls: 'text-blue-600 bg-blue-500/10 border-blue-500/20' },
  analytics: { label: 'Analytics', icon: BarChart3, cls: 'text-violet-600 bg-violet-500/10 border-violet-500/20' },
  custom: { label: 'Custom', icon: Sparkles, cls: 'text-amber-600 bg-amber-500/10 border-amber-500/20' },
};

function WidgetMiniGrid({ widgets }: { widgets: DashboardTemplate['widgets'] }) {
  const maxY = Math.max(1, ...widgets.map((w) => w.y + w.h));
  return (
    <div
      className="grid gap-px rounded-md bg-muted/30 border border-border/40 overflow-hidden"
      style={{
        gridTemplateColumns: 'repeat(12, 1fr)',
        gridAutoRows: `${Math.max(4, Math.min(6, 60 / maxY))}px`,
      }}
    >
      {widgets.map((w) => (
        <div
          key={w.id}
          className="rounded-[2px] bg-primary/15"
          style={{
            gridColumn: `${w.x + 1} / span ${w.w}`,
            gridRow: `${w.y + 1} / span ${w.h}`,
          }}
        />
      ))}
    </div>
  );
}

function TemplateCard({
  template,
  onApply,
  onDelete,
  isApplying,
}: {
  template: DashboardTemplate;
  onApply: () => void;
  onDelete?: () => void;
  isApplying: boolean;
}) {
  const cat = CATEGORY_CONFIG[template.category] || CATEGORY_CONFIG.general;
  const CatIcon = cat.icon;

  return (
    <div className="group rounded-lg border border-border/70 hover:border-border transition-all overflow-hidden">
      <div className="p-3">
        <WidgetMiniGrid widgets={template.widgets} />
      </div>

      <div className="px-3 pb-3 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[13px] font-semibold truncate">{template.name}</p>
            <p className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">
              {template.description}
            </p>
          </div>
          <Badge
            variant="outline"
            className={cn('shrink-0 text-[10px] font-medium border', cat.cls)}
          >
            <CatIcon className="h-2.5 w-2.5 mr-0.5" />
            {cat.label}
          </Badge>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            className="flex-1 h-7 text-[12px] gap-1"
            onClick={onApply}
            disabled={isApplying}
          >
            {isApplying ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Check className="h-3 w-3" />
            )}
            Apply
          </Button>
          {onDelete && (
            <Button
              size="sm"
              variant="ghost"
              className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
              onClick={onDelete}
            >
              <Trash2 className="h-3 w-3" />
            </Button>
          )}
        </div>

        <p className="text-[10px] text-muted-foreground/60">
          {template.widgets.length} widgets
          {template.isBuiltIn && ' · Built-in'}
        </p>
      </div>
    </div>
  );
}

export function DashboardTemplates() {
  const [open, setOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [templateDesc, setTemplateDesc] = useState('');
  const [applyingId, setApplyingId] = useState<string | null>(null);

  const { data: templates = [], isLoading } = useDashboardTemplatesQuery();
  const { applyTemplate, saveAsTemplate, deleteTemplate } = useDashboardLayoutMutations();
  const { setWidgets, setEditMode } = useDashboardBuilder();

  const handleApply = async (template: DashboardTemplate) => {
    setApplyingId(template.id);
    try {
      const result = await applyTemplate.mutateAsync(template.id);
      setWidgets(result.widgets);
      setEditMode(false);
      toast.success(`Applied "${template.name}" template`);
      setOpen(false);
    } catch {
      toast.error('Failed to apply template');
    } finally {
      setApplyingId(null);
    }
  };

  const handleSave = async () => {
    if (!templateName.trim()) {
      toast.error('Please enter a template name');
      return;
    }
    try {
      await saveAsTemplate.mutateAsync({
        name: templateName.trim(),
        description: templateDesc.trim(),
      });
      toast.success(`Saved as "${templateName.trim()}"`);
      setTemplateName('');
      setTemplateDesc('');
      setSaveOpen(false);
    } catch {
      toast.error('Failed to save template');
    }
  };

  const handleDelete = async (template: DashboardTemplate) => {
    try {
      await deleteTemplate.mutateAsync(template.name);
      toast.success(`Deleted "${template.name}"`);
    } catch {
      toast.error('Failed to delete template');
    }
  };

  const builtIn = templates.filter((t) => t.isBuiltIn);
  const custom = templates.filter((t) => !t.isBuiltIn);

  return (
    <>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="outline" size="sm" className="gap-1.5">
            <LayoutTemplate className="h-4 w-4" />
            Templates
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-[380px] sm:w-[440px] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Dashboard Templates</SheetTitle>
            <SheetDescription>
              Choose a pre-built layout or apply one you saved.
            </SheetDescription>
          </SheetHeader>

          <div className="mt-4 space-y-5">
            <Button
              variant="outline"
              size="sm"
              className="w-full gap-1.5 border-dashed"
              onClick={() => setSaveOpen(true)}
            >
              <Save className="h-3.5 w-3.5" />
              Save Current Layout as Template
            </Button>

            {isLoading ? (
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-32 rounded-lg bg-muted/30 animate-pulse" />
                ))}
              </div>
            ) : (
              <>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                    Built-in Templates
                  </p>
                  <div className="grid grid-cols-1 gap-3">
                    {builtIn.map((t) => (
                      <TemplateCard
                        key={t.id}
                        template={t}
                        onApply={() => handleApply(t)}
                        isApplying={applyingId === t.id}
                      />
                    ))}
                  </div>
                </div>

                {custom.length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                      Your Templates
                    </p>
                    <div className="grid grid-cols-1 gap-3">
                      {custom.map((t) => (
                        <TemplateCard
                          key={t.id}
                          template={t}
                          onApply={() => handleApply(t)}
                          onDelete={() => handleDelete(t)}
                          isApplying={applyingId === t.id}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <Dialog open={saveOpen} onOpenChange={setSaveOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Save as Template</DialogTitle>
            <DialogDescription>
              Save your current dashboard layout so you can reuse it later.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <label className="text-[12px] font-medium text-foreground">Name</label>
              <Input
                placeholder="e.g. My Fundraising Dashboard"
                className="mt-1 h-8 text-[13px]"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                autoFocus
              />
            </div>
            <div>
              <label className="text-[12px] font-medium text-foreground">Description</label>
              <Textarea
                placeholder="Optional description..."
                className="mt-1 min-h-[60px] resize-none text-[13px]"
                value={templateDesc}
                onChange={(e) => setTemplateDesc(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setSaveOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSave}
              disabled={saveAsTemplate.isPending || !templateName.trim()}
              className="gap-1.5"
            >
              {saveAsTemplate.isPending && <Loader2 className="h-3 w-3 animate-spin" />}
              Save Template
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
