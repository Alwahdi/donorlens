'use client';

import { useCallback, useRef, useState } from 'react';
import type { Editor } from '@tiptap/react';
import { Popover, PopoverContent, PopoverTrigger } from '@dl/ui/components/ui/popover';
import { Button, Input, Label } from '@dl/ui/components/ui';
import { Tooltip, TooltipContent, TooltipTrigger } from '@dl/ui/components/ui/tooltip';
import { cn } from '@dl/ui/lib/utils';
import { ImageIcon, Upload, Link as LinkIcon } from 'lucide-react';

const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2 MB

interface ImagePopoverProps {
  editor: Editor;
  className?: string;
}

export function ImagePopover({ editor, className }: ImagePopoverProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'url' | 'upload'>('url');
  const [url, setUrl] = useState('');
  const [alt, setAlt] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const insertImage = useCallback(
    (src: string, altText?: string) => {
      editor
        .chain()
        .focus()
        .setImage({ src, alt: altText || '' })
        .run();
      setOpen(false);
      setUrl('');
      setAlt('');
      setError('');
    },
    [editor]
  );

  const handleUrlSubmit = () => {
    const trimmed = url.trim();
    if (!trimmed) return;
    insertImage(trimmed, alt);
  };

  const processFile = useCallback(
    (file: File) => {
      setError('');
      if (!file.type.startsWith('image/')) {
        setError('File must be an image');
        return;
      }
      if (file.size > MAX_FILE_SIZE) {
        setError('Image must be under 2 MB');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          insertImage(reader.result, file.name);
        }
      };
      reader.readAsDataURL(file);
    },
    [insertImage]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) processFile(file);
    },
    [processFile]
  );

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) processFile(file);
    },
    [processFile]
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button type="button" variant="ghost" size="icon" className={cn('h-7 w-7', className)}>
              <ImageIcon className="h-3.5 w-3.5" />
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={5}>
          Insert image
        </TooltipContent>
      </Tooltip>
      <PopoverContent className="w-[340px] p-0" align="start">
        <div className="flex border-b border-border/40">
          <button
            type="button"
            className={cn(
              'flex-1 px-3 py-2 text-[12px] font-medium transition-colors',
              tab === 'url'
                ? 'border-b-2 border-primary text-foreground'
                : 'text-muted-foreground hover:text-foreground'
            )}
            onClick={() => setTab('url')}
          >
            <LinkIcon className="mr-1.5 inline h-3 w-3" />
            URL
          </button>
          <button
            type="button"
            className={cn(
              'flex-1 px-3 py-2 text-[12px] font-medium transition-colors',
              tab === 'upload'
                ? 'border-b-2 border-primary text-foreground'
                : 'text-muted-foreground hover:text-foreground'
            )}
            onClick={() => setTab('upload')}
          >
            <Upload className="mr-1.5 inline h-3 w-3" />
            Upload
          </button>
        </div>

        <div className="p-3 space-y-3">
          {tab === 'url' ? (
            <>
              <div className="space-y-1.5">
                <Label className="text-[11px] font-medium text-muted-foreground">Image URL</Label>
                <Input
                  className="h-8 text-[13px]"
                  placeholder="https://example.com/image.jpg"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleUrlSubmit()}
                  autoFocus
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11px] font-medium text-muted-foreground">
                  Alt text (optional)
                </Label>
                <Input
                  className="h-8 text-[13px]"
                  placeholder="Describe the image"
                  value={alt}
                  onChange={(e) => setAlt(e.target.value)}
                />
              </div>
              <Button
                size="sm"
                className="h-7 w-full text-[12px]"
                onClick={handleUrlSubmit}
                disabled={!url.trim()}
              >
                Insert Image
              </Button>
            </>
          ) : (
            <>
              <div
                className={cn(
                  'flex flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-8 transition-colors cursor-pointer',
                  isDragging
                    ? 'border-primary bg-primary/5'
                    : 'border-border/60 hover:border-border hover:bg-muted/30'
                )}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileRef.current?.click()}
              >
                <Upload className="h-6 w-6 text-muted-foreground mb-2" />
                <p className="text-[12px] font-medium text-foreground">
                  Drop an image here or click to browse
                </p>
                <p className="text-[11px] text-muted-foreground mt-1">PNG, JPG, GIF up to 2 MB</p>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
              />
            </>
          )}
          {error && <p className="text-[11px] text-destructive">{error}</p>}
        </div>
      </PopoverContent>
    </Popover>
  );
}
