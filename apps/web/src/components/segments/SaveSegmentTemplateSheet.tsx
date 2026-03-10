'use client';

import { useState, type FormEvent } from 'react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from '@dl/ui/components/ui/sheet';
import { Button } from '@dl/ui/components/ui/button';
import { Input } from '@dl/ui/components/ui/input';
import { Label } from '@dl/ui/components/ui/label';
import { Textarea } from '@dl/ui/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import { toast } from 'sonner';
import { AgentDots } from '@/components/ui/agent-loader';
import { useSegmentTemplateMutations } from '@dl/api';
import type { Segment, SegmentTemplateCategory } from '@dl/api';

const CATEGORIES: { value: SegmentTemplateCategory; label: string }[] = [
  { value: 'engagement', label: 'Engagement' },
  { value: 'retention', label: 'Retention' },
  { value: 'acquisition', label: 'Acquisition' },
  { value: 'loyalty', label: 'Loyalty' },
  { value: 'custom', label: 'Custom' },
];

interface SaveSegmentTemplateSheetProps {
  segment: Segment | null;
  open: boolean;
  onClose: () => void;
}

export function SaveSegmentTemplateSheet({
  segment,
  open,
  onClose,
}: SaveSegmentTemplateSheetProps) {
  const { create } = useSegmentTemplateMutations();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<SegmentTemplateCategory>('custom');

  const reset = () => {
    setName('');
    setDescription('');
    setCategory('custom');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!segment || !name.trim()) return;

    try {
      const rules = typeof segment.rules === 'string' ? JSON.parse(segment.rules) : segment.rules;
      await create.mutateAsync({
        name: name.trim(),
        description: description.trim() || undefined,
        category,
        rules,
      });
      toast.success('Saved as template');
      reset();
      onClose();
    } catch (err: any) {
      toast.error(err.message ?? 'Failed to save template');
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        if (!o) {
          reset();
          onClose();
        }
      }}
    >
      <SheetContent className="flex flex-col p-0 sm:max-w-md gap-0">
        <SheetHeader className="shrink-0 border-b border-border/60 px-6 py-4">
          <SheetTitle className="text-[15px] font-semibold">Save as Template</SheetTitle>
          <SheetDescription className="text-[12px]">
            Save &ldquo;{segment?.name}&rdquo; rules as a reusable template.
          </SheetDescription>
        </SheetHeader>

        <form id="save-template-form" onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          <div className="space-y-1.5">
            <Label htmlFor="tpl-name" className="text-[13px]">
              Template Name
            </Label>
            <Input
              id="tpl-name"
              className="h-9 text-[13px]"
              placeholder="e.g. High-Value Donors"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tpl-desc" className="text-[13px]">
              Description
            </Label>
            <Textarea
              id="tpl-desc"
              className="text-[13px] min-h-[60px]"
              placeholder="Optional description..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-[13px]">Category</Label>
            <Select
              value={category}
              onValueChange={(v) => setCategory(v as SegmentTemplateCategory)}
            >
              <SelectTrigger className="h-9 text-[13px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c.value} value={c.value} className="text-[13px]">
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </form>

        <SheetFooter className="shrink-0 border-t border-border/60 px-6 py-3 gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="text-[13px]"
            onClick={() => {
              reset();
              onClose();
            }}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="save-template-form"
            size="sm"
            className="text-[13px]"
            disabled={create.isPending || !name.trim()}
          >
            {create.isPending && <AgentDots size="sm" />}
            Save Template
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
