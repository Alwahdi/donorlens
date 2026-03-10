'use client';

import type { Editor } from '@tiptap/react';
import { cn } from '@dl/ui/lib/utils';

interface EditorStatusBarProps {
  editor: Editor | null;
  className?: string;
}

export function EditorStatusBar({ editor, className }: EditorStatusBarProps) {
  if (!editor) return null;

  const chars = editor.storage.characterCount?.characters?.() ?? 0;
  const words = editor.storage.characterCount?.words?.() ?? 0;
  const readingTime = Math.max(1, Math.ceil(words / 200));

  return (
    <div
      className={cn(
        'flex items-center justify-between border-t border-border/40 bg-muted/20 px-3 py-1',
        className
      )}
    >
      <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
        <span>
          {words} word{words !== 1 ? 's' : ''}
        </span>
        <span>
          {chars} character{chars !== 1 ? 's' : ''}
        </span>
        <span>~{readingTime} min read</span>
      </div>
    </div>
  );
}
