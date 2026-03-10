'use client';

import { BubbleMenu } from '@tiptap/react/menus';
import type { Editor } from '@tiptap/react';
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Link as LinkIcon,
  Highlighter,
  Palette,
} from 'lucide-react';
import { TooltipProvider } from '@dl/ui/components/ui/tooltip';
import { ToolbarButton } from './ToolbarButton';
import { ColorPicker } from './ColorPicker';

interface EditorBubbleMenuProps {
  editor: Editor;
}

export function EditorBubbleMenu({ editor }: EditorBubbleMenuProps) {
  return (
    <BubbleMenu editor={editor}>
      <TooltipProvider delayDuration={200}>
        <div className="flex items-center gap-0.5 rounded-lg border border-border bg-popover px-1 py-0.5 shadow-lg">
          <ToolbarButton
            onClick={() => editor.chain().focus().toggleBold().run()}
            isActive={editor.isActive('bold')}
            tooltip="Bold"
            shortcut="Ctrl+B"
          >
            <Bold className="h-3.5 w-3.5" />
          </ToolbarButton>

          <ToolbarButton
            onClick={() => editor.chain().focus().toggleItalic().run()}
            isActive={editor.isActive('italic')}
            tooltip="Italic"
            shortcut="Ctrl+I"
          >
            <Italic className="h-3.5 w-3.5" />
          </ToolbarButton>

          <ToolbarButton
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            isActive={editor.isActive('underline')}
            tooltip="Underline"
            shortcut="Ctrl+U"
          >
            <UnderlineIcon className="h-3.5 w-3.5" />
          </ToolbarButton>

          <ToolbarButton
            onClick={() => editor.chain().focus().toggleStrike().run()}
            isActive={editor.isActive('strike')}
            tooltip="Strikethrough"
          >
            <Strikethrough className="h-3.5 w-3.5" />
          </ToolbarButton>

          <div className="mx-0.5 h-4 w-px bg-border" />

          <ToolbarButton
            onClick={() => {
              if (editor.isActive('link')) {
                editor.chain().focus().unsetLink().run();
              } else {
                const url = window.prompt('Enter URL:', 'https://');
                if (url) {
                  editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
                }
              }
            }}
            isActive={editor.isActive('link')}
            tooltip={editor.isActive('link') ? 'Remove link' : 'Add link'}
          >
            <LinkIcon className="h-3.5 w-3.5" />
          </ToolbarButton>

          <ColorPicker
            value={editor.getAttributes('textStyle').color}
            onChange={(color) => {
              if (color) {
                editor.chain().focus().setColor(color).run();
              } else {
                editor.chain().focus().unsetColor().run();
              }
            }}
            tooltip="Text color"
          >
            <Palette className="h-3.5 w-3.5" />
          </ColorPicker>

          <ColorPicker
            value={editor.getAttributes('highlight').color}
            onChange={(color) => {
              if (color) {
                editor.chain().focus().toggleHighlight({ color }).run();
              } else {
                editor.chain().focus().unsetHighlight().run();
              }
            }}
            tooltip="Highlight"
          >
            <Highlighter className="h-3.5 w-3.5" />
          </ColorPicker>
        </div>
      </TooltipProvider>
    </BubbleMenu>
  );
}
