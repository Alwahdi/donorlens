'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import { cn } from '@dl/ui/lib/utils';
import { createEditorExtensions } from './editor/extensions';
import { EditorToolbar } from './editor/EditorToolbar';
import { EditorBubbleMenu } from './editor/EditorBubbleMenu';
import { EditorStatusBar } from './editor/EditorStatusBar';
import { EmailPreview } from './EmailPreview';
import { ErrorBoundary } from '@/components/ui/error-boundary';
import { reportError } from '@/lib/error-reporting';

export interface EmailEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  showStatusBar?: boolean;
  showBubbleMenu?: boolean;
  showPreviewToggle?: boolean;
  minHeight?: string;
}

export function EmailEditor({
  value,
  onChange,
  placeholder = 'Write your email content...',
  disabled = false,
  className,
  showStatusBar = true,
  showBubbleMenu = true,
  showPreviewToggle = true,
  minHeight = '240px',
}: EmailEditorProps) {
  const [isFocused, setIsFocused] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showSource, setShowSource] = useState(false);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: createEditorExtensions({ placeholder }),
    content: value || '',
    editable: !disabled,
    onUpdate: ({ editor }) => {
      isInternalUpdate.current = true;
      onChange(editor.getHTML());
      queueMicrotask(() => {
        isInternalUpdate.current = false;
      });
    },
    onFocus: () => setIsFocused(true),
    onBlur: () => setIsFocused(false),
    editorProps: {
      attributes: {
        class: cn(
          'prose prose-sm max-w-none',
          'text-[13px] leading-[1.7] text-foreground/85',
          'prose-headings:text-foreground/90 prose-headings:font-semibold',
          'prose-p:text-foreground/80',
          'prose-strong:text-foreground/90',
          'prose-a:text-primary',
          'prose-blockquote:text-muted-foreground prose-blockquote:border-border/50',
          'prose-code:text-foreground/75',
          'focus:outline-none',
          'px-4 py-3'
        ),
        style: `min-height: ${minHeight}`,
      },
      handleDrop: (view, event) => {
        const file = event.dataTransfer?.files?.[0];
        if (file?.type.startsWith('image/')) {
          event.preventDefault();
          if (file.size > 2 * 1024 * 1024) return true;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              const { schema } = view.state;
              const coordinates = view.posAtCoords({
                left: event.clientX,
                top: event.clientY,
              });
              if (coordinates) {
                const node = schema.nodes.image.create({ src: reader.result });
                const transaction = view.state.tr.insert(coordinates.pos, node);
                view.dispatch(transaction);
              }
            }
          };
          reader.readAsDataURL(file);
          return true;
        }
        return false;
      },
    },
  });

  // Sync external value changes (e.g. template selection) into the editor
  const isInternalUpdate = useRef(false);
  useEffect(() => {
    if (!editor || isInternalUpdate.current) return;
    const currentHtml = editor.getHTML();
    if (value !== currentHtml) {
      editor.commands.setContent(value || '', { emitUpdate: false });
    }
  }, [value, editor]);

  const handleInsertMergeField = useCallback(
    (field: string) => {
      if (!editor) return;
      editor.chain().focus().insertContent(field).run();
    },
    [editor]
  );

  if (showPreview) {
    return (
      <ErrorBoundary compact onError={reportError}>
        <div className={cn('space-y-2', className)}>
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-muted-foreground">Preview</span>
            <button
              type="button"
              className="text-[12px] font-medium text-primary hover:underline"
              onClick={() => setShowPreview(false)}
            >
              Back to Editor
            </button>
          </div>
          <EmailPreview html={value} />
        </div>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary compact onError={reportError}>
      <div
        className={cn(
          'flex flex-col rounded-lg border border-input bg-card overflow-hidden',
          'transition-colors duration-150',
          isFocused && 'ring-1 ring-ring border-ring',
          disabled && 'opacity-50 cursor-not-allowed',
          className
        )}
      >
        <EditorToolbar
          editor={editor}
          showSource={showSource}
          onToggleSource={() => setShowSource(!showSource)}
          showPreview={showPreview}
          onTogglePreview={showPreviewToggle ? () => setShowPreview(true) : undefined}
          onInsertMergeField={handleInsertMergeField}
        />

        {showSource ? (
          <textarea
            className="w-full px-4 py-3 font-mono text-[12px] bg-card text-foreground focus:outline-none resize-y"
            style={{ minHeight }}
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              editor?.commands.setContent(e.target.value, { emitUpdate: false });
            }}
            disabled={disabled}
          />
        ) : (
          <div
            className={cn(
              'flex-1 min-h-0 overflow-y-auto',
              '[&_.ProseMirror]:min-h-full',
              '[&_.ProseMirror.is-editor-empty]:before:content-[attr(data-placeholder)]',
              '[&_.ProseMirror.is-editor-empty]:before:text-muted-foreground/60',
              '[&_.ProseMirror.is-editor-empty]:before:pointer-events-none',
              '[&_.ProseMirror.is-editor-empty]:before:float-left',
              '[&_.ProseMirror.is-editor-empty]:before:h-0'
            )}
          >
            {editor && showBubbleMenu && <EditorBubbleMenu editor={editor} />}
            <EditorContent editor={editor} />
          </div>
        )}

        {showStatusBar && <EditorStatusBar editor={editor} />}
      </div>
    </ErrorBoundary>
  );
}
