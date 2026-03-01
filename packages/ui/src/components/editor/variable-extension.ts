'use client';

import { Node, mergeAttributes } from '@tiptap/core';

/**
 * Variable Extension for TipTap
 *
 * Handles merge variables in the format {{variable.path}}
 * Renders as inline, non-editable chips/badges
 */

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    variable: {
      /**
       * Insert a variable node
       */
      insertVariable: (path: string) => ReturnType;
    };
  }
}

export interface VariableNodeAttrs {
  path: string;
}

export const VariableExtension = Node.create({
  name: 'variable',

  group: 'inline',

  inline: true,

  atom: true,

  selectable: true,

  draggable: false,

  addAttributes() {
    return {
      path: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-path'),
        renderHTML: (attributes) => ({
          'data-path': attributes.path,
        }),
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'span[data-type="variable"]',
      },
      {
        // Parse {{variable.path}} format from text
        tag: 'span.variable-node',
      },
    ];
  },

  renderHTML({ node, HTMLAttributes }) {
    return [
      'span',
      mergeAttributes(HTMLAttributes, {
        'data-type': 'variable',
        'data-path': node.attrs.path,
        class: 'variable-node',
        contenteditable: 'false',
      }),
      `{{${node.attrs.path}}}`,
    ];
  },

  addCommands() {
    return {
      insertVariable:
        (path: string) =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            attrs: { path },
          });
        },
    };
  },

  // Input rule to convert {{path}} to variable node while typing
  addInputRules() {
    return [];
  },
});

/**
 * Helper function to serialize editor content to string with {{variable}} format
 */
export function serializeToText(html: string): string {
  // Replace variable node HTML with {{path}} format
  return html
    .replace(/<span[^>]*data-type="variable"[^>]*data-path="([^"]*)"[^>]*>[^<]*<\/span>/g, '{{$1}}')
    .replace(/<[^>]+>/g, '')
    .trim();
}

/**
 * Helper function to parse text with {{variables}} to editor-compatible format
 */
export function parseVariables(text: string): string {
  // Convert {{path}} to variable node HTML
  return text.replace(
    /\{\{([^}]+)\}\}/g,
    '<span data-type="variable" data-path="$1" class="variable-node" contenteditable="false">{{$1}}</span>'
  );
}

/**
 * Get variable display label from path
 */
export function getVariableLabel(path: string): string {
  const parts = path.split('.');
  const field = parts[parts.length - 1];

  // Convert camelCase to Title Case
  return field
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (str) => str.toUpperCase())
    .trim();
}

/**
 * Variable categories and their available fields
 */
export const VARIABLE_CATEGORIES = {
  contact: {
    label: 'Contact',
    variables: [
      { path: 'contact.firstName', label: 'First Name' },
      { path: 'contact.lastName', label: 'Last Name' },
      { path: 'contact.email', label: 'Email' },
      { path: 'contact.totalGiven', label: 'Total Given' },
    ],
  },
  donation: {
    label: 'Donation',
    variables: [
      { path: 'donation.amount', label: 'Amount' },
      { path: 'donation.date', label: 'Date' },
      { path: 'donation.receiptNumber', label: 'Receipt Number' },
    ],
  },
  organization: {
    label: 'Organization',
    variables: [
      { path: 'organization.name', label: 'Name' },
      { path: 'organization.taxId', label: 'Tax ID' },
    ],
  },
} as const;

export type VariableCategory = keyof typeof VARIABLE_CATEGORIES;
