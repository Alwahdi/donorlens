/**
 * Rich Text Editor Components
 *
 * TipTap-based rich text editor with merge variable support for email templates.
 */

export { RichTextEditor, useRichTextEditor, type RichTextEditorProps } from './rich-text-editor';
export { EditorToolbar, type EditorToolbarProps } from './editor-toolbar';
export { VariablePicker, type VariablePickerProps } from './variable-picker';
export {
  VariableExtension,
  VARIABLE_CATEGORIES,
  serializeToText,
  parseVariables,
  getVariableLabel,
  type VariableNodeAttrs,
  type VariableCategory,
} from './variable-extension';
