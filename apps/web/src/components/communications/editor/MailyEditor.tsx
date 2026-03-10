'use client';

import { useCallback, useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import dynamic from 'next/dynamic';
import { cn } from '@dl/ui/lib/utils';

const MailyEditorComponent = dynamic(() => import('@maily-to/core').then((mod) => mod.Editor), {
  ssr: false,
  loading: () => (
    <div className="flex-1 flex items-center justify-center bg-muted/10">
      <p className="text-[12px] text-muted-foreground animate-pulse">Loading editor...</p>
    </div>
  ),
});

function useMailyStyles() {
  useEffect(() => {
    const id = 'maily-editor-styles';
    if (document.getElementById(id)) return;
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = '/maily-editor.css';
    // Insert before existing stylesheets so app CSS overrides take precedence
    const firstStyle = document.head.querySelector('style, link[rel="stylesheet"]');
    if (firstStyle) {
      document.head.insertBefore(link, firstStyle);
    } else {
      document.head.appendChild(link);
    }
    return () => {
      document.getElementById(id)?.remove();
    };
  }, []);
}

type TipTapEditor = any;

export interface MailyEditorHandle {
  getEditor: () => TipTapEditor | null;
  getJson: () => object | null;
  getHtml: () => string;
  loadHtml: (html: string) => void;
}

interface MailyEmailEditorProps {
  className?: string;
  onReady?: () => void;
  initialHtml?: string | null;
}

export const MailyEmailEditor = forwardRef<MailyEditorHandle, MailyEmailEditorProps>(
  function MailyEmailEditor({ className, onReady, initialHtml }, ref) {
    useMailyStyles();

    const editorRef = useRef<TipTapEditor | null>(null);

    useImperativeHandle(ref, () => ({
      getEditor: () => editorRef.current,
      getJson: () => editorRef.current?.getJSON() ?? null,
      getHtml: () => editorRef.current?.getHTML() ?? '',
      loadHtml: (html: string) => editorRef.current?.commands.setContent(html),
    }));

    const handleCreate = useCallback(
      (editor: TipTapEditor) => {
        editorRef.current = editor;
        onReady?.();
      },
      [onReady]
    );

    return (
      <div
        className={cn(
          'maily-editor-wrapper flex-1 min-h-0 flex flex-col overflow-hidden',
          className
        )}
      >
        <MailyEditorComponent
          contentHtml={initialHtml || ''}
          onCreate={handleCreate}
          config={{
            hasMenuBar: true,
            spellCheck: true,
            wrapClassName: 'maily-wrap',
            toolbarClassName: 'maily-toolbar',
            contentClassName: 'maily-content',
            immediatelyRender: false,
          }}
        />
      </div>
    );
  }
);
