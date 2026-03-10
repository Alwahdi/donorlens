'use client';

import { useMemo } from 'react';
import DOMPurify from 'isomorphic-dompurify';

interface NarrativeBlockProps {
  content: string;
  section?: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderMarkdown(text: string): string {
  // Escape HTML entities first to prevent injection, then apply markdown transforms
  return escapeHtml(text)
    .replace(/\*\*(.*?)\*\*/g, '<strong class="font-semibold text-foreground">$1</strong>')
    .replace(
      /^\s*[-*]\s+(.*)$/gm,
      '<li class="flex items-start gap-1.5"><span class="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-foreground/40"></span><span>$1</span></li>'
    )
    .replace(/((?:<li.*?<\/li>\s*)+)/g, '<ul class="list-none pl-0 space-y-1">$1</ul>')
    .replace(/\n/g, '<br />');
}

export function NarrativeBlock({ content, section }: NarrativeBlockProps) {
  const html = useMemo(
    () => DOMPurify.sanitize(renderMarkdown(content), { ADD_ATTR: ['class'] }),
    [content]
  );

  return (
    <div>
      {section && (
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          {section}
        </p>
      )}
      <div
        className="text-[13px] leading-relaxed text-foreground/80"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}
