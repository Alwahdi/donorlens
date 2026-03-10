'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Editor } from '@tiptap/react';
import { Popover, PopoverContent, PopoverTrigger } from '@dl/ui/components/ui/popover';
import { Button, Input, Label } from '@dl/ui/components/ui';
import { Tooltip, TooltipContent, TooltipTrigger } from '@dl/ui/components/ui/tooltip';
import { cn } from '@dl/ui/lib/utils';
import { Link as LinkIcon, ExternalLink, Trash2 } from 'lucide-react';

interface LinkPopoverProps {
  editor: Editor;
  className?: string;
}

export function LinkPopover({ editor, className }: LinkPopoverProps) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState('');
  const [newTab, setNewTab] = useState(true);

  const isActive = editor.isActive('link');

  useEffect(() => {
    if (open && isActive) {
      const attrs = editor.getAttributes('link');
      setUrl(attrs.href ?? '');
      setNewTab(attrs.target === '_blank');
    } else if (open) {
      setUrl('https://');
      setNewTab(true);
    }
  }, [open, isActive, editor]);

  const handleApply = useCallback(() => {
    const trimmed = url.trim();
    if (!trimmed) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
    } else {
      editor
        .chain()
        .focus()
        .extendMarkRange('link')
        .setLink({ href: trimmed, target: newTab ? '_blank' : null })
        .run();
    }
    setOpen(false);
  }, [editor, url, newTab]);

  const handleRemove = useCallback(() => {
    editor.chain().focus().extendMarkRange('link').unsetLink().run();
    setOpen(false);
  }, [editor]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant={isActive ? 'secondary' : 'ghost'}
              size="icon"
              className={cn('h-7 w-7', isActive && 'bg-muted', className)}
            >
              <LinkIcon className="h-3.5 w-3.5" />
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={5}>
          {isActive ? 'Edit link' : 'Add link'}
          <kbd className="ml-1.5 inline-flex items-center rounded border border-border/60 bg-muted px-1 py-0.5 text-[10px] font-mono text-muted-foreground">
            Ctrl+K
          </kbd>
        </TooltipContent>
      </Tooltip>
      <PopoverContent className="w-[320px] p-3 space-y-3" align="start">
        <div className="space-y-1.5">
          <Label className="text-[11px] font-medium text-muted-foreground">URL</Label>
          <Input
            className="h-8 text-[13px]"
            placeholder="https://example.com"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleApply()}
            autoFocus
          />
        </div>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={newTab}
            onChange={(e) => setNewTab(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-border accent-primary"
          />
          <span className="text-[12px] text-muted-foreground flex items-center gap-1">
            <ExternalLink className="h-3 w-3" />
            Open in new tab
          </span>
        </label>
        <div className="flex items-center gap-2">
          <Button size="sm" className="h-7 text-[12px] flex-1" onClick={handleApply}>
            {isActive ? 'Update' : 'Apply'}
          </Button>
          {isActive && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-[12px] text-destructive hover:text-destructive"
              onClick={handleRemove}
            >
              <Trash2 className="mr-1 h-3 w-3" />
              Remove
            </Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
