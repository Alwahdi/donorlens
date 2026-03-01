'use client';

import * as React from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import { EditorToolbar } from './editor-toolbar';
import { VariablePicker } from './variable-picker';
import { VariableExtension, parseVariables } from './variable-extension';
import { cn } from '../../lib/utils';

export interface RichTextEditorProps {
  /** HTML content value */
  value?: string;
  /** Callback when content changes (returns HTML) */
  onChange?: (value: string) => void;
  /** Placeholder text */
  placeholder?: string;
  /** Additional CSS classes */
  className?: string;
  /** Whether the editor is disabled */
  disabled?: boolean;
  /** Minimum height of the editor */
  minHeight?: string;
  /** Whether to show the toolbar */
  showToolbar?: boolean;
  /** Whether to show the variable picker */
  showVariablePicker?: boolean;
  /** Custom toolbar className */
  toolbarClassName?: string;
  /** ID for the editor element */
  id?: string;
}

/**
 * RichTextEditor - TipTap-based rich text editor with merge variable support
 *
 * Features:
 * - Full formatting toolbar (bold, italic, strikethrough, links, lists, headings)
 * - Merge variable support with {{variable.path}} syntax
 * - Variable picker for easy insertion
 * - Controlled and uncontrolled modes
 * - Tailwind styling matching existing UI components
 */
export function RichTextEditor({
  value = '',
  onChange,
  placeholder = 'Start typing...',
  className,
  disabled = false,
  minHeight = '150px',
  showToolbar = true,
  showVariablePicker = true,
  toolbarClassName,
  id,
}: RichTextEditorProps) {
  const [isFocused, setIsFocused] = React.useState(false);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        // Disable code block for email templates
        codeBlock: false,
        // Configure heading levels
        heading: {
          levels: [1, 2, 3],
        },
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: 'text-primary underline cursor-pointer',
        },
      }),
      Placeholder.configure({
        placeholder,
        emptyEditorClass:
          'before:content-[attr(data-placeholder)] before:text-muted-foreground before:pointer-events-none before:absolute before:top-0 before:left-0',
      }),
      VariableExtension,
    ],
    content: value ? parseVariables(value) : '',
    editable: !disabled,
    onUpdate: ({ editor }) => {
      onChange?.(editor.getHTML());
    },
    onFocus: () => setIsFocused(true),
    onBlur: () => setIsFocused(false),
    editorProps: {
      attributes: {
        class: cn(
          'prose prose-sm dark:prose-invert max-w-none',
          'focus:outline-none',
          'min-h-[inherit]',
          'px-3 py-2'
        ),
        ...(id && { id }),
      },
    },
  });

  // Update editor content when value prop changes externally
  React.useEffect(() => {
    if (editor && value !== undefined) {
      const currentContent = editor.getHTML();
      const parsedValue = value ? parseVariables(value) : '';

      // Only update if content is actually different to prevent cursor jumping
      if (currentContent !== parsedValue && !editor.isFocused) {
        editor.commands.setContent(parsedValue, { emitUpdate: false });
      }
    }
  }, [value, editor]);

  // Update editable state when disabled prop changes
  React.useEffect(() => {
    if (editor) {
      editor.setEditable(!disabled);
    }
  }, [disabled, editor]);

  return (
    <div
      className={cn(
        'rounded-md border bg-background',
        'transition-colors duration-150',
        isFocused && 'ring-2 ring-ring ring-offset-2 ring-offset-background',
        disabled && 'opacity-50 cursor-not-allowed',
        className
      )}
    >
      {showToolbar && (
        <div className="flex items-center justify-between">
          <EditorToolbar editor={editor} className={toolbarClassName} />
          {showVariablePicker && (
            <div className="border-b bg-muted/30 px-2 py-1">
              <VariablePicker editor={editor} />
            </div>
          )}
        </div>
      )}
      <div
        style={{ minHeight }}
        className={cn(
          'relative',
          // Variable node styling
          '[&_.variable-node]:inline-flex',
          '[&_.variable-node]:items-center',
          '[&_.variable-node]:rounded-md',
          '[&_.variable-node]:bg-primary/10',
          '[&_.variable-node]:px-1.5',
          '[&_.variable-node]:py-0.5',
          '[&_.variable-node]:text-xs',
          '[&_.variable-node]:font-medium',
          '[&_.variable-node]:text-primary',
          '[&_.variable-node]:border',
          '[&_.variable-node]:border-primary/20',
          '[&_.variable-node]:mx-0.5',
          '[&_.variable-node]:select-none',
          // Prose styling adjustments
          '[&_.ProseMirror]:min-h-[inherit]',
          '[&_.ProseMirror]:h-full',
          // Placeholder positioning
          '[&_.ProseMirror.is-editor-empty]:before:content-[attr(data-placeholder)]',
          '[&_.ProseMirror.is-editor-empty]:before:text-muted-foreground',
          '[&_.ProseMirror.is-editor-empty]:before:pointer-events-none',
          '[&_.ProseMirror.is-editor-empty]:before:float-left',
          '[&_.ProseMirror.is-editor-empty]:before:h-0'
        )}
      >
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}

/**
 * Hook to access the editor instance for advanced use cases
 */
export function useRichTextEditor() {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Link.configure({
        openOnClick: false,
      }),
      Placeholder,
      VariableExtension,
    ],
  });

  return editor;
}
