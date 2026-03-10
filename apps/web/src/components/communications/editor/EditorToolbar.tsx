'use client';

import type { Editor } from '@tiptap/react';
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  List,
  ListOrdered,
  Minus,
  Undo2,
  Redo2,
  Highlighter,
  Palette,
  Eye,
  Code,
  ChevronDown,
} from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import { Separator } from '@dl/ui/components/ui/separator';
import { TooltipProvider } from '@dl/ui/components/ui/tooltip';
import { cn } from '@dl/ui/lib/utils';
import { ToolbarButton } from './ToolbarButton';
import { LinkPopover } from './LinkPopover';
import { ImagePopover } from './ImagePopover';
import { ColorPicker } from './ColorPicker';
import { MergeFieldDropdown } from '../MergeFieldDropdown';
import { FONT_FAMILIES, FONT_SIZES } from './extensions';

const triggerClass = cn(
  'h-7 rounded-md border-0 bg-transparent px-2 text-[11px] font-medium text-foreground/80 shadow-none',
  'hover:bg-muted/50 transition-colors cursor-pointer',
  'focus:ring-0 focus:ring-offset-0 focus:outline-none',
  'gap-1 [&>svg]:h-3 [&>svg]:w-3 [&>svg]:text-muted-foreground/50'
);

function FontFamilySelect({ editor }: { editor: Editor }) {
  const current = editor.getAttributes('textStyle').fontFamily || '__default';

  return (
    <Select
      value={current}
      onValueChange={(val) => {
        if (val === '__default') {
          editor.chain().focus().unsetFontFamily().run();
        } else {
          editor.chain().focus().setFontFamily(val).run();
        }
      }}
    >
      <SelectTrigger className={cn(triggerClass, 'max-w-[120px]')}>
        <SelectValue placeholder="Font" />
      </SelectTrigger>
      <SelectContent className="max-h-64">
        {FONT_FAMILIES.map((f) => (
          <SelectItem
            key={f.value || '__default'}
            value={f.value || '__default'}
            className="text-[11px]"
            style={f.value ? { fontFamily: f.value } : undefined}
          >
            {f.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function FontSizeSelect({ editor }: { editor: Editor }) {
  const current = editor.getAttributes('textStyle').fontSize || '__default';

  return (
    <Select
      value={current}
      onValueChange={(val) => {
        if (val === '__default') {
          (editor.chain().focus() as any).unsetFontSize().run();
        } else {
          (editor.chain().focus() as any).setFontSize(val).run();
        }
      }}
    >
      <SelectTrigger className={cn(triggerClass, 'w-[72px]')}>
        <SelectValue placeholder="Size" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="__default" className="text-[11px]">
          Default
        </SelectItem>
        {FONT_SIZES.map((s) => (
          <SelectItem key={s.value} value={s.value} className="text-[11px]">
            {s.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function HeadingSelect({ editor }: { editor: Editor }) {
  const current = editor.isActive('heading', { level: 1 })
    ? '1'
    : editor.isActive('heading', { level: 2 })
      ? '2'
      : editor.isActive('heading', { level: 3 })
        ? '3'
        : '0';

  return (
    <Select
      value={current}
      onValueChange={(val) => {
        if (val === '0') {
          editor.chain().focus().setParagraph().run();
        } else {
          editor
            .chain()
            .focus()
            .toggleHeading({ level: Number(val) as 1 | 2 | 3 })
            .run();
        }
      }}
    >
      <SelectTrigger className={cn(triggerClass, 'w-[92px]')}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="0" className="text-[11px]">
          Paragraph
        </SelectItem>
        <SelectItem value="1" className="text-[11px]">
          Heading 1
        </SelectItem>
        <SelectItem value="2" className="text-[11px]">
          Heading 2
        </SelectItem>
        <SelectItem value="3" className="text-[11px]">
          Heading 3
        </SelectItem>
      </SelectContent>
    </Select>
  );
}

interface EditorToolbarProps {
  editor: Editor | null;
  showSource: boolean;
  onToggleSource: () => void;
  showPreview?: boolean;
  onTogglePreview?: () => void;
  onInsertMergeField: (field: string) => void;
  className?: string;
}

export function EditorToolbar({
  editor,
  showSource,
  onToggleSource,
  showPreview,
  onTogglePreview,
  onInsertMergeField,
  className,
}: EditorToolbarProps) {
  if (!editor) return null;

  const textColor = editor.getAttributes('textStyle').color;
  const highlightColor = editor.getAttributes('highlight').color;

  return (
    <TooltipProvider delayDuration={300}>
      <div
        className={cn(
          'flex flex-wrap items-center gap-0.5 border-b border-border/40 bg-card px-2 py-1',
          className
        )}
      >
        {/* Block type + Font */}
        <HeadingSelect editor={editor} />
        <FontFamilySelect editor={editor} />
        <FontSizeSelect editor={editor} />

        <Separator orientation="vertical" className="mx-1 h-4" />

        {/* Text formatting */}
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBold().run()}
          isActive={editor.isActive('bold')}
          disabled={!editor.can().chain().focus().toggleBold().run()}
          tooltip="Bold"
          shortcut="Ctrl+B"
        >
          <Bold className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          onClick={() => editor.chain().focus().toggleItalic().run()}
          isActive={editor.isActive('italic')}
          disabled={!editor.can().chain().focus().toggleItalic().run()}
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

        <Separator orientation="vertical" className="mx-1 h-4" />

        {/* Colors */}
        <ColorPicker
          value={textColor}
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
          value={highlightColor}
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

        <Separator orientation="vertical" className="mx-1 h-4" />

        {/* Alignment */}
        <ToolbarButton
          onClick={() => editor.chain().focus().setTextAlign('left').run()}
          isActive={editor.isActive({ textAlign: 'left' })}
          tooltip="Align left"
        >
          <AlignLeft className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          onClick={() => editor.chain().focus().setTextAlign('center').run()}
          isActive={editor.isActive({ textAlign: 'center' })}
          tooltip="Align center"
        >
          <AlignCenter className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          onClick={() => editor.chain().focus().setTextAlign('right').run()}
          isActive={editor.isActive({ textAlign: 'right' })}
          tooltip="Align right"
        >
          <AlignRight className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          onClick={() => editor.chain().focus().setTextAlign('justify').run()}
          isActive={editor.isActive({ textAlign: 'justify' })}
          tooltip="Justify"
        >
          <AlignJustify className="h-3.5 w-3.5" />
        </ToolbarButton>

        <Separator orientation="vertical" className="mx-1 h-4" />

        {/* Lists */}
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          isActive={editor.isActive('bulletList')}
          tooltip="Bullet list"
        >
          <List className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          isActive={editor.isActive('orderedList')}
          tooltip="Numbered list"
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </ToolbarButton>

        <Separator orientation="vertical" className="mx-1 h-4" />

        {/* Insert */}
        <LinkPopover editor={editor} />
        <ImagePopover editor={editor} />

        <ToolbarButton
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
          tooltip="Horizontal rule"
        >
          <Minus className="h-3.5 w-3.5" />
        </ToolbarButton>

        <MergeFieldDropdown onSelect={onInsertMergeField} />

        <Separator orientation="vertical" className="mx-1 h-4" />

        {/* History */}
        <ToolbarButton
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().chain().focus().undo().run()}
          tooltip="Undo"
          shortcut="Ctrl+Z"
        >
          <Undo2 className="h-3.5 w-3.5" />
        </ToolbarButton>

        <ToolbarButton
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().chain().focus().redo().run()}
          tooltip="Redo"
          shortcut="Ctrl+Shift+Z"
        >
          <Redo2 className="h-3.5 w-3.5" />
        </ToolbarButton>

        {/* Spacer */}
        <div className="flex-1" />

        {/* View controls */}
        <ToolbarButton onClick={onToggleSource} isActive={showSource} tooltip="View source">
          <Code className="h-3.5 w-3.5" />
        </ToolbarButton>

        {onTogglePreview && (
          <ToolbarButton onClick={onTogglePreview} isActive={showPreview} tooltip="Preview email">
            <Eye className="h-3.5 w-3.5" />
          </ToolbarButton>
        )}
      </div>
    </TooltipProvider>
  );
}
