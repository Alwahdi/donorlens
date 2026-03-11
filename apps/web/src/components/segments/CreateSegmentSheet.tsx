'use client';

import { useState, useEffect, type FormEvent } from 'react';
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
import { ScrollArea } from '@dl/ui/components/ui/scroll-area';
import { ArrowLeft, LayoutTemplate, PenLine } from 'lucide-react';
import { toast } from 'sonner';
import { AgentDots } from '@/components/ui/agent-loader';
import { useSegmentMutations, useSegmentSuggestionsQuery } from '@dl/api';
import { ContentAssistButton } from '@/components/content-assist';
import { SmartSuggestBar } from '@/components/ai/SmartSuggestBar';
import type { RuleGroup } from '@dl/api';
import { SegmentBuilder } from './SegmentBuilder';
import { SegmentPreview } from './SegmentPreview';
import { SegmentTemplatePicker } from './SegmentTemplatePicker';

interface CreateSegmentSheetProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  initialValues?: { name: string; description: string | null; rules: RuleGroup } | null;
  editSegment?: { id: string; name: string; description: string | null; rules: RuleGroup } | null;
}

const DEFAULT_RULES: RuleGroup = { combinator: 'and', rules: [] };

type Step = 'choose' | 'form';

export function CreateSegmentSheet({
  open,
  onClose,
  onSuccess,
  initialValues,
  editSegment,
}: CreateSegmentSheetProps) {
  const { create, update } = useSegmentMutations();
  const { data: segmentSuggestions = [] } = useSegmentSuggestionsQuery();
  const isEdit = !!editSegment;
  const seed = editSegment ?? initialValues;
  const [step, setStep] = useState<Step>(seed ? 'form' : 'choose');
  const [name, setName] = useState(seed?.name ?? '');
  const [description, setDescription] = useState(seed?.description ?? '');
  const [rules, setRules] = useState<RuleGroup>(seed?.rules ?? DEFAULT_RULES);

  useEffect(() => {
    if (open && seed) {
      setName(seed.name);
      setDescription(seed.description ?? '');
      setRules(seed.rules);
      setStep('form');
    }
  }, [open]);

  const reset = () => {
    setStep('choose');
    setName('');
    setDescription('');
    setRules(DEFAULT_RULES);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleTemplateSelect = (template: {
    name: string;
    description: string | null;
    rules: RuleGroup;
  }) => {
    setName(template.name);
    setDescription(template.description ?? '');
    setRules(template.rules);
    setStep('form');
  };

  const handleScratch = () => {
    setName('');
    setDescription('');
    setRules(DEFAULT_RULES);
    setStep('form');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Segment name is required');
      return;
    }

    try {
      if (isEdit && editSegment) {
        await update.mutateAsync({
          id: editSegment.id,
          data: {
            name: name.trim(),
            description: description.trim() || undefined,
            rules,
          },
        });
        toast.success('Segment updated');
      } else {
        await create.mutateAsync({
          name: name.trim(),
          description: description.trim() || undefined,
          rules,
          isDynamic: true,
        });
        toast.success('Segment created');
      }
      reset();
      onClose();
      onSuccess?.();
    } catch (err: any) {
      toast.error(err.message ?? `Failed to ${isEdit ? 'update' : 'create'} segment`);
    }
  };

  // When opened with initialValues, skip directly to form
  const effectiveStep = initialValues ? 'form' : step;

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        if (!o) handleClose();
      }}
    >
      <SheetContent className="flex flex-col p-0 sm:max-w-lg gap-0">
        {effectiveStep === 'choose' ? (
          <>
            <SheetHeader className="shrink-0 border-b border-border/60 px-6 py-4">
              <SheetTitle className="text-[15px] font-semibold">Create Segment</SheetTitle>
              <SheetDescription className="text-[12px]">
                Start from a template or build from scratch.
              </SheetDescription>
            </SheetHeader>

            <ScrollArea className="flex-1">
              <div className="px-6 py-5 space-y-4">
                <button
                  type="button"
                  onClick={handleScratch}
                  className="flex w-full items-center gap-3 rounded-lg border border-border/60 bg-card p-3.5 text-left transition-all hover:border-border hover:shadow-sm"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted">
                    <PenLine className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-[13px] font-semibold text-foreground">Start from scratch</p>
                    <p className="text-[12px] text-muted-foreground">Build custom rules manually</p>
                  </div>
                </button>

                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-border/40" />
                  </div>
                  <div className="relative flex justify-center">
                    <span className="bg-background px-2 text-[11px] text-muted-foreground">
                      or pick a template
                    </span>
                  </div>
                </div>

                <SegmentTemplatePicker onSelect={handleTemplateSelect} />
              </div>
            </ScrollArea>

            <SheetFooter className="shrink-0 border-t border-border/60 px-6 py-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-[13px]"
                onClick={handleClose}
              >
                Cancel
              </Button>
            </SheetFooter>
          </>
        ) : (
          <>
            <SheetHeader className="shrink-0 border-b border-border/60 px-6 py-4">
              <SheetTitle className="text-[15px] font-semibold">
                {isEdit ? 'Edit Segment' : 'Create Segment'}
              </SheetTitle>
              <SheetDescription className="text-[12px]">
                {isEdit
                  ? 'Update segment name, description, or rules.'
                  : 'Define rules to group contacts dynamically.'}
              </SheetDescription>
            </SheetHeader>

            <ScrollArea className="flex-1">
              <form
                id="create-segment-form"
                onSubmit={handleSubmit}
                className="space-y-5 px-6 py-5"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="seg-name" className="text-[13px]">
                    Name
                  </Label>
                  <Input
                    id="seg-name"
                    className="h-9 text-[13px]"
                    placeholder="e.g. Major Donors"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="seg-desc" className="text-[13px]">
                      Description
                    </Label>
                    <ContentAssistButton
                      recipeId="segment-description"
                      context={{ rulesSummary: name || 'Custom segment' }}
                      onAccept={setDescription}
                      disabled={!name}
                    />
                  </div>
                  <Textarea
                    id="seg-desc"
                    className="text-[13px] min-h-[60px]"
                    placeholder="Optional description..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>

                {segmentSuggestions.length > 0 && (
                  <SmartSuggestBar
                    suggestions={segmentSuggestions}
                    onAccept={(s) => {
                      if (s.data.name) setName(s.data.name as string);
                      if (s.data.rules)
                        setRules({ combinator: 'and', rules: s.data.rules as any[] });
                    }}
                    label="Quick segments"
                    className="mb-4"
                  />
                )}

                <div className="space-y-1.5">
                  <Label className="text-[13px]">Rules</Label>
                  <SegmentBuilder rules={rules} onChange={setRules} />
                </div>

                <SegmentPreview rules={rules} />
              </form>
            </ScrollArea>

            <SheetFooter className="shrink-0 border-t border-border/60 px-6 py-3 gap-2">
              {!initialValues && !isEdit && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="mr-auto text-[13px]"
                  onClick={() => setStep('choose')}
                >
                  <ArrowLeft className="mr-1 h-3.5 w-3.5" />
                  Back
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-[13px]"
                onClick={handleClose}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="create-segment-form"
                size="sm"
                className="text-[13px]"
                disabled={(isEdit ? update.isPending : create.isPending) || !name.trim()}
              >
                {(isEdit ? update.isPending : create.isPending) && <AgentDots size="sm" />}
                {isEdit ? 'Save Changes' : 'Create Segment'}
              </Button>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
