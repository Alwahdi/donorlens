'use client';

import { useMemo } from 'react';
import { cn } from '@dl/ui/lib/utils';

interface EmailPreviewProps {
  html: string;
  className?: string;
}

export function EmailPreview({ html, className }: EmailPreviewProps) {
  const srcDoc = useMemo(() => {
    const baseStyles = `
      <style>
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
          font-size: 14px;
          line-height: 1.6;
          color: #1a1a1a;
          margin: 0;
          padding: 24px;
          background: #ffffff;
        }
        img { max-width: 100%; height: auto; }
        a { color: #2563eb; }
        h1 { font-size: 24px; font-weight: 700; margin: 16px 0 8px; }
        h2 { font-size: 20px; font-weight: 600; margin: 14px 0 6px; }
        h3 { font-size: 16px; font-weight: 600; margin: 12px 0 4px; }
        p { margin: 8px 0; }
        ul, ol { padding-left: 24px; margin: 8px 0; }
      </style>
    `;
    return `<!DOCTYPE html><html><head><meta charset="utf-8">${baseStyles}</head><body>${html || '<p style="color:#999">No content to preview</p>'}</body></html>`;
  }, [html]);

  return (
    <div
      className={cn(
        'rounded-md border border-border/60 bg-white overflow-hidden',
        className
      )}
    >
      <div className="flex items-center gap-1.5 border-b bg-muted/30 px-3 py-1.5">
        <div className="flex gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
        </div>
        <span className="text-[11px] text-muted-foreground ml-1">Email Preview</span>
      </div>
      <iframe
        srcDoc={srcDoc}
        sandbox="allow-same-origin"
        title="Email preview"
        className="w-full min-h-[400px] border-0"
        style={{ background: '#fff' }}
      />
    </div>
  );
}
