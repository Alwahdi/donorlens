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
import { ScrollArea } from '@dl/ui/components/ui/scroll-area';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useSegmentMutations } from '@dl/api';
import type { RuleGroup } from '@dl/api';
import { SegmentBuilder } from './SegmentBuilder';
import { SegmentPreview } from './SegmentPreview';

interface CreateSegmentSheetProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const DEFAULT_RULES: RuleGroup = { combinator: 'and', rules: [] };

export function CreateSegmentSheet({ open, onClose, onSuccess }: CreateSegmentSheetProps) {
  const { create } = useSegmentMutations();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [rules, setRules] = useState<RuleGroup>(DEFAULT_RULES);

  const reset = () => {
    setName('');
    setDescription('');
    setRules(DEFAULT_RULES);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Segment name is required');
      return;
    }

    try {
      await create.mutateAsync({
        name: name.trim(),
        description: description.trim() || undefined,
        rules,
        isDynamic: true,
      });
      toast.success('Segment created');
      reset();
      onClose();
      onSuccess?.();
    } catch (err: any) {
      toast.error(err.message ?? 'Failed to create segment');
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
      <SheetContent className="flex flex-col p-0 sm:max-w-lg gap-0">
        <SheetHeader className="shrink-0 border-b border-border/60 px-6 py-4">
          <SheetTitle className="text-[15px] font-semibold">Create Segment</SheetTitle>
          <SheetDescription className="text-[12px]">
            Define rules to group contacts dynamically.
          </SheetDescription>
        </SheetHeader>

        <ScrollArea className="flex-1">
          <form id="create-segment-form" onSubmit={handleSubmit} className="space-y-5 px-6 py-5">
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
              <Label htmlFor="seg-desc" className="text-[13px]">
                Description
              </Label>
              <Textarea
                id="seg-desc"
                className="text-[13px] min-h-[60px]"
                placeholder="Optional description..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-[13px]">Rules</Label>
              <SegmentBuilder rules={rules} onChange={setRules} />
            </div>

            <SegmentPreview rules={rules} />
          </form>
        </ScrollArea>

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
            form="create-segment-form"
            size="sm"
            className="text-[13px]"
            disabled={create.isPending || !name.trim()}
          >
            {create.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
            Create Segment
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
