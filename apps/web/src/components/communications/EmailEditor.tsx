'use client';

import { useCallback, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import {
  Bold,
  Italic,
  Strikethrough,
  Link as LinkIcon,
  Unlink,
  List,
  ListOrdered,
  Heading1,
  Heading2,
  Heading3,
  ImageIcon,
  Eye,
  Code,
} from 'lucide-react';
import { Button } from '@dl/ui/components/ui';
import { Separator } from '@dl/ui/components/ui/separator';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@dl/ui/components/ui/tooltip';
import { cn } from '@dl/ui/lib/utils';
import { MergeFieldDropdown } from './MergeFieldDropdown';
import { EmailPreview } from './EmailPreview';

interface ToolbarButtonProps {
  onClick: () => void;
  isActive?: boolean;
  disabled?: boolean;
  tooltip: string;
  children: React.ReactNode;
}

function ToolbarButton({ onClick, isActive, disabled, tooltip, children }: ToolbarButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant={isActive ? 'secondary' : 'ghost'}
          size="icon"
          onClick={onClick}
          disabled={disabled}
          className={cn('h-7 w-7', isActive && 'bg-muted')}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={5}>
        {tooltip}
      </TooltipContent>
    </Tooltip>
  );
}

export interface EmailEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

export function EmailEditor({
  value,
  onChange,
  placeholder = 'Write your email content...',
  disabled = false,
  className,
}: EmailEditorProps) {
  const [isFocused, setIsFocused] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showSource, setShowSource] = useState(false);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        codeBlock: false,
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: 'text-primary underline cursor-pointer',
        },
      }),
      Image.configure({
        HTMLAttributes: {
          class: 'max-w-full h-auto rounded',
        },
        allowBase64: true,
      }),
      Placeholder.configure({
        placeholder,
        emptyEditorClass:
          'before:content-[attr(data-placeholder)] before:text-muted-foreground before:pointer-events-none before:absolute before:top-0 before:left-0',
      }),
    ],
    content: value || '',
    editable: !disabled,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
    onFocus: () => setIsFocused(true),
    onBlur: () => setIsFocused(false),
    editorProps: {
      attributes: {
        class: cn(
          'prose prose-sm dark:prose-invert max-w-none',
          'focus:outline-none',
          'min-h-[240px]',
          'px-4 py-3'
        ),
      },
    },
  });

  const handleLinkClick = useCallback(() => {
    if (!editor) return;
    const previousUrl = editor.getAttributes('link').href;
    const url = window.prompt('Enter URL:', previousUrl || 'https://');
    if (url === null) return;
    if (url === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
  }, [editor]);

  const handleImageClick = useCallback(() => {
    if (!editor) return;
    const url = window.prompt('Enter image URL:', 'https://');
    if (!url) return;
    editor.chain().focus().setImage({ src: url }).run();
  }, [editor]);

  const handleInsertMergeField = useCallback(
    (field: string) => {
      if (!editor) return;
      editor.chain().focus().insertContent(field).run();
    },
    [editor]
  );

  if (showPreview) {
    return (
      <div className={cn('space-y-2', className)}>
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-medium text-muted-foreground">Preview</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowPreview(false)}
            className="h-7 text-[12px]"
          >
            Back to Editor
          </Button>
        </div>
        <EmailPreview html={value} />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'rounded-md border border-input bg-background',
        'transition-colors duration-150',
        isFocused && 'ring-1 ring-ring',
        disabled && 'opacity-50 cursor-not-allowed',
        className
      )}
    >
      <TooltipProvider delayDuration={300}>
        <div className="flex items-center justify-between border-b bg-muted/30 px-1.5 py-1">
          <div className="flex items-center gap-0.5">
            <ToolbarButton
              onClick={() => editor?.chain().focus().toggleBold().run()}
              isActive={editor?.isActive('bold')}
              disabled={!editor?.can().chain().focus().toggleBold().run()}
              tooltip="Bold (Ctrl+B)"
            >
              <Bold className="h-3.5 w-3.5" />
            </ToolbarButton>

            <ToolbarButton
              onClick={() => editor?.chain().focus().toggleItalic().run()}
              isActive={editor?.isActive('italic')}
              disabled={!editor?.can().chain().focus().toggleItalic().run()}
              tooltip="Italic (Ctrl+I)"
            >
              <Italic className="h-3.5 w-3.5" />
            </ToolbarButton>

            <ToolbarButton
              onClick={() => editor?.chain().focus().toggleStrike().run()}
              isActive={editor?.isActive('strike')}
              disabled={!editor?.can().chain().focus().toggleStrike().run()}
              tooltip="Strikethrough"
            >
              <Strikethrough className="h-3.5 w-3.5" />
            </ToolbarButton>

            <Separator orientation="vertical" className="mx-1 h-5" />

            <ToolbarButton
              onClick={handleLinkClick}
              isActive={editor?.isActive('link')}
              tooltip={editor?.isActive('link') ? 'Edit Link' : 'Add Link'}
            >
              <LinkIcon className="h-3.5 w-3.5" />
            </ToolbarButton>

            {editor?.isActive('link') && (
              <ToolbarButton
                onClick={() => editor.chain().focus().unsetLink().run()}
                tooltip="Remove Link"
              >
                <Unlink className="h-3.5 w-3.5" />
              </ToolbarButton>
            )}

            <ToolbarButton onClick={handleImageClick} tooltip="Insert Image">
              <ImageIcon className="h-3.5 w-3.5" />
            </ToolbarButton>

            <Separator orientation="vertical" className="mx-1 h-5" />

            <ToolbarButton
              onClick={() => editor?.chain().focus().toggleBulletList().run()}
              isActive={editor?.isActive('bulletList')}
              tooltip="Bullet List"
            >
              <List className="h-3.5 w-3.5" />
            </ToolbarButton>

            <ToolbarButton
              onClick={() => editor?.chain().focus().toggleOrderedList().run()}
              isActive={editor?.isActive('orderedList')}
              tooltip="Numbered List"
            >
              <ListOrdered className="h-3.5 w-3.5" />
            </ToolbarButton>

            <Separator orientation="vertical" className="mx-1 h-5" />

            <ToolbarButton
              onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
              isActive={editor?.isActive('heading', { level: 1 })}
              tooltip="Heading 1"
            >
              <Heading1 className="h-3.5 w-3.5" />
            </ToolbarButton>

            <ToolbarButton
              onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
              isActive={editor?.isActive('heading', { level: 2 })}
              tooltip="Heading 2"
            >
              <Heading2 className="h-3.5 w-3.5" />
            </ToolbarButton>

            <ToolbarButton
              onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
              isActive={editor?.isActive('heading', { level: 3 })}
              tooltip="Heading 3"
            >
              <Heading3 className="h-3.5 w-3.5" />
            </ToolbarButton>

            <Separator orientation="vertical" className="mx-1 h-5" />

            <MergeFieldDropdown onSelect={handleInsertMergeField} />
          </div>

          <div className="flex items-center gap-0.5">
            <ToolbarButton
              onClick={() => setShowSource(!showSource)}
              isActive={showSource}
              tooltip="View Source"
            >
              <Code className="h-3.5 w-3.5" />
            </ToolbarButton>
            <ToolbarButton
              onClick={() => setShowPreview(true)}
              tooltip="Preview Email"
            >
              <Eye className="h-3.5 w-3.5" />
            </ToolbarButton>
          </div>
        </div>
      </TooltipProvider>

      {showSource ? (
        <textarea
          className="w-full min-h-[240px] px-4 py-3 font-mono text-[12px] bg-background text-foreground focus:outline-none resize-y"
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
            '[&_.ProseMirror]:min-h-[240px]',
            '[&_.ProseMirror]:h-full',
            '[&_.ProseMirror.is-editor-empty]:before:content-[attr(data-placeholder)]',
            '[&_.ProseMirror.is-editor-empty]:before:text-muted-foreground',
            '[&_.ProseMirror.is-editor-empty]:before:pointer-events-none',
            '[&_.ProseMirror.is-editor-empty]:before:float-left',
            '[&_.ProseMirror.is-editor-empty]:before:h-0'
          )}
        >
          <EditorContent editor={editor} />
        </div>
      )}
    </div>
  );
}
