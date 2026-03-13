'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Monitor,
  Smartphone,
  Star,
  Reply,
  MoreHorizontal,
  Archive,
  Trash2,
  Clock,
  ChevronDown,
} from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import DOMPurify from 'dompurify';

type Viewport = 'desktop' | 'mobile';

interface EmailPreviewProps {
  html: string;
  subject?: string;
  fromName?: string;
  previewText?: string;
  className?: string;
  defaultViewport?: Viewport;
  showViewportToggle?: boolean;
}

export function EmailPreview({
  html,
  subject,
  fromName,
  previewText,
  className,
  defaultViewport = 'desktop',
  showViewportToggle = true,
}: EmailPreviewProps) {
  const [viewport, setViewport] = useState<Viewport>(defaultViewport);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const initializedRef = useRef(false);

  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    setIsDark(root.classList.contains('dark'));
    const observer = new MutationObserver(() => setIsDark(root.classList.contains('dark')));
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  const styles = useMemo(() => {
    const bg = isDark ? '#090f20' : '#ffffff';
    const fg = isDark ? '#c8d4e0' : '#1a1a1a';
    const fgMuted = isDark ? '#8da0b8' : '#6b7280';
    const borderColor = isDark ? '#1a2f4a' : '#e5e7eb';
    const linkColor = isDark ? '#5aa6f7' : '#2563eb';
    return `
      body {
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
        font-size: 13px; line-height: 1.7; color: ${fg};
        margin: 0; padding: 16px; background: ${bg};
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
      }
      img { max-width: 100%; height: auto; }
      a { color: ${linkColor}; }
      h1 { font-size: 22px; font-weight: 700; margin: 16px 0 8px; color: ${fg}; }
      h2 { font-size: 18px; font-weight: 600; margin: 14px 0 6px; color: ${fg}; }
      h3 { font-size: 15px; font-weight: 600; margin: 12px 0 4px; color: ${fg}; }
      p { margin: 8px 0; }
      ul, ol { padding-left: 24px; margin: 8px 0; }
      blockquote { border-left: 3px solid ${borderColor}; padding-left: 16px; margin: 12px 0; color: ${fgMuted}; }
      mark { border-radius: 2px; padding: 0 2px; }
      hr { border: none; border-top: 1px solid ${borderColor}; margin: 16px 0; }
      table { border-collapse: collapse; }
    `;
  }, [isDark]);

  const emptyMsg = useMemo(() => {
    const fgMuted = isDark ? '#8da0b8' : '#6b7280';
    return `<div style="display:flex;align-items:center;justify-content:center;min-height:200px;color:${fgMuted};font-size:13px">No content to preview</div>`;
  }, [isDark]);

  // Initial srcDoc for the first render only
  const initialSrcDoc = useMemo(() => {
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>${styles}</style></head><body>${sanitizedHtml || emptyMsg}</body></html>`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sanitize HTML to prevent XSS in email previews
  const sanitizedHtml = useMemo(() => {
    if (!html) return '';
    return DOMPurify.sanitize(html, {
      ADD_TAGS: ['style'],
      ADD_ATTR: ['target', 'style'],
      FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input'],
      FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover'],
    });
  }, [html]);

  // Write directly into the iframe document to avoid full reload flashing
  const updateIframeContent = useCallback(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    try {
      const doc = iframe.contentDocument;
      if (!doc) return;

      if (!initializedRef.current) {
        // First time — write the full document
        doc.open();
        doc.write(
          `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style id="preview-styles">${styles}</style></head><body>${sanitizedHtml || emptyMsg}</body></html>`
        );
        doc.close();
        initializedRef.current = true;
      } else {
        // Subsequent updates — only update body and styles (no flash)
        const styleEl = doc.getElementById('preview-styles');
        if (styleEl) styleEl.textContent = styles;
        if (doc.body) doc.body.innerHTML = sanitizedHtml || emptyMsg;
      }
    } catch {
      /* sandbox */
    }
  }, [sanitizedHtml, styles, emptyMsg]);

  // Update content when html or theme changes
  useEffect(() => {
    updateIframeContent();
  }, [updateIframeContent]);

  // Initialize iframe on load
  const handleIframeLoad = useCallback(() => {
    if (!initializedRef.current) {
      updateIframeContent();
    }
  }, [updateIframeContent]);

  const displaySubject = subject || 'No subject';
  const displayFrom = fromName || 'Your Organization';
  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const dateStr = now.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });

  return (
    <div className={cn('overflow-hidden flex flex-col bg-card/80', className)}>
      {/* Email client toolbar */}
      <div className="flex shrink-0 items-center justify-between border-b border-border/40 bg-card px-3 py-1.5">
        <div className="flex items-center gap-0.5">
          {[Archive, Trash2, Clock].map((Icon, i) => (
            <button
              key={i}
              type="button"
              className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground/60 hover:text-muted-foreground hover:bg-muted/30 transition-colors"
            >
              <Icon className="h-3.5 w-3.5" />
            </button>
          ))}
        </div>

        {showViewportToggle && (
          <div className="flex items-center gap-0.5 rounded-md border border-border/60 bg-muted/20 p-0.5">
            <button
              type="button"
              className={cn(
                'flex items-center justify-center h-6 w-6 rounded transition-all',
                viewport === 'desktop'
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
              onClick={() => setViewport('desktop')}
              title="Desktop view"
            >
              <Monitor className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              className={cn(
                'flex items-center justify-center h-6 w-6 rounded transition-all',
                viewport === 'mobile'
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
              onClick={() => setViewport('mobile')}
              title="Mobile view"
            >
              <Smartphone className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-0.5">
          {[Reply, MoreHorizontal].map((Icon, i) => (
            <button
              key={i}
              type="button"
              className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground/60 hover:text-muted-foreground hover:bg-muted/30 transition-colors"
            >
              <Icon className="h-3.5 w-3.5" />
            </button>
          ))}
        </div>
      </div>

      {/* Email thread area */}
      <div
        className={cn(
          'flex flex-1 min-h-0 justify-center overflow-y-auto',
          viewport === 'mobile' ? 'py-6 px-4 bg-muted/20' : 'bg-muted/10'
        )}
      >
        <div
          className={cn('w-full h-full transition-all', viewport === 'mobile' && 'max-w-[375px]')}
        >
          {viewport === 'mobile' ? (
            <div className="rounded-[24px] border-2 border-border/60 overflow-hidden shadow-2xl">
              {/* Phone notch */}
              <div className="flex items-center justify-center py-2 bg-card">
                <div className="h-1 w-20 rounded-full bg-border/60" />
              </div>
              <EmailContent
                displaySubject={displaySubject}
                displayFrom={displayFrom}
                timeStr={timeStr}
                dateStr={dateStr}
                iframeRef={iframeRef}
                onIframeLoad={handleIframeLoad}
                compact
              />
              {/* Phone home bar */}
              <div className="flex items-center justify-center py-2 bg-card border-t border-border/40">
                <div className="h-1 w-28 rounded-full bg-border/60" />
              </div>
            </div>
          ) : (
            <EmailContent
              displaySubject={displaySubject}
              displayFrom={displayFrom}
              timeStr={timeStr}
              dateStr={dateStr}
              iframeRef={iframeRef}
              onIframeLoad={handleIframeLoad}
            />
          )}
        </div>
      </div>
    </div>
  );
}

interface EmailContentProps {
  displaySubject: string;
  displayFrom: string;
  timeStr: string;
  dateStr: string;
  iframeRef: React.RefObject<HTMLIFrameElement>;
  onIframeLoad: () => void;
  compact?: boolean;
}

function EmailContent({
  displaySubject,
  displayFrom,
  timeStr,
  dateStr,
  iframeRef,
  onIframeLoad,
  compact,
}: EmailContentProps) {
  return (
    <div className="flex flex-col h-full bg-card">
      {/* Subject */}
      <div className={cn('border-b border-border/40', compact ? 'px-3 py-2' : 'px-4 py-2.5')}>
        <div className="flex items-center justify-between gap-2">
          <h2
            className={cn(
              'font-semibold text-foreground/90 leading-snug truncate',
              compact ? 'text-[13px]' : 'text-[14px]'
            )}
          >
            {displaySubject}
          </h2>
          <Star className="h-3.5 w-3.5 shrink-0 text-muted-foreground/20" />
        </div>
      </div>

      {/* Sender */}
      <div className={cn('border-b border-border/40', compact ? 'px-3 py-2' : 'px-4 py-2.5')}>
        <div className="flex items-center gap-2.5">
          <div
            className={cn(
              'shrink-0 flex items-center justify-center rounded-full font-semibold text-[11px] bg-primary/10 text-primary',
              compact ? 'h-7 w-7' : 'h-8 w-8'
            )}
          >
            {displayFrom.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold text-foreground/90 truncate">
                {displayFrom}
              </span>
              <span className="text-[10px] text-muted-foreground/70 tabular-nums">{timeStr}</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="text-[11px] text-muted-foreground/70">to me</span>
              <ChevronDown className="h-2.5 w-2.5 text-muted-foreground/40" />
              <span className="text-[10px] text-muted-foreground/40 ml-1 tabular-nums">
                {dateStr}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Email body */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        <iframe
          ref={iframeRef}
          sandbox="allow-same-origin"
          title="Email preview"
          onLoad={onIframeLoad}
          className="w-full h-full border-0 block bg-card"
          style={{ minHeight: compact ? '300px' : '400px' }}
        />
      </div>
    </div>
  );
}
