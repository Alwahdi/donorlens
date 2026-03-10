'use client';

import { useRef, useCallback, useState, forwardRef, useImperativeHandle } from 'react';
import dynamic from 'next/dynamic';
import type { EditorRef } from 'react-email-editor';
import { cn } from '@dl/ui/lib/utils';

const ReactEmailEditor = dynamic(() => import('react-email-editor'), {
  ssr: false,
  loading: () => (
    <div className="flex-1 flex items-center justify-center bg-muted/10">
      <p className="text-[12px] text-muted-foreground animate-pulse">Loading editor...</p>
    </div>
  ),
});

const MERGE_TAGS = {
  firstName: { name: 'First Name', value: '{firstName}' },
  lastName: { name: 'Last Name', value: '{lastName}' },
  email: { name: 'Email', value: '{email}' },
  orgName: { name: 'Organization', value: '{orgName}' },
  totalGiven: { name: 'Total Given', value: '{totalGiven}' },
  lastGiftAmount: { name: 'Last Gift Amount', value: '{lastGiftAmount}' },
  lastGiftDate: { name: 'Last Gift Date', value: '{lastGiftDate}' },
  donorTier: { name: 'Donor Tier', value: '{donorTier}' },
};

// Navy glass palette — derived from app's --glass-bg, --card, --border tokens
// Can't use real backdrop-filter inside iframe, so we use opaque navy equivalents
// that blend visually with the host app's frosted-glass aesthetic.
const DONORLENS_THEME = {
  name: 'donorlens_navy',
  extends: 'modern_dark',
  isClassic: false,
  isDark: true,
  mapping: {
    borderRadius: {
      none: '0',
      min: '3px',
      mid: '8px',
      max: '12px',
      full: '50%',
    },
    colors: {
      // Accent — electric blue (#4d9ef5) with subtle progression
      accent_01: '#5aa6f7', // hover/active highlights
      accent_02: '#4d9ef5', // primary accent
      accent_03: '#3d8de0', // pressed state
      accent_04: '#1b3f6b', // accent muted
      accent_05: '#122a4d', // accent bg

      // UI chrome — navy glass simulation
      primary_01: '#dfe6ef', // brightest text (headings)
      primary_02: '#b8c5d6', // body text
      primary_03: '#8da0b8', // secondary text / labels
      primary_04: '#5c7590', // dim text / placeholders
      primary_05: '#3a5472', // disabled text
      primary_06: '#1a2f4a', // borders — matches rgba(255,255,255,0.08) on navy
      primary_07: '#0e1e38', // elevated panel (glass-card equivalent)
      primary_08: '#0b1628', // panel surface (glass-bg equivalent)
      primary_09: '#07101e', // canvas recessed
      primary_10: '#040b16', // canvas bg (app --background)
      primary_11: '#020710', // deepest void
    },
  },
};

const CUSTOM_CSS = `
  /* ── Typography ─────────────────────────────────────────── */
  .blockbuilder-preferences { font-size: 13px !important; }
  .blockbuilder-content-tool .tool-name {
    font-size: 11px !important;
    color: #8da0b8 !important;
    letter-spacing: 0.01em;
  }

  /* ── Branding strip ─────────────────────────────────────── */
  .branding { display: none !important; }

  /* ── Canvas — dot-grid matching host app ─────────────────── */
  .blockbuilder-canvas {
    background-color: #040b16 !important;
    background-image:
      radial-gradient(circle, rgba(77,158,245,0.045) 1px, transparent 1px) !important;
    background-size: 20px 20px !important;
  }

  /* ── Left tool panel — navy glass surface ────────────────── */
  .blockbuilder-content-tools {
    background: linear-gradient(
      180deg,
      rgba(11, 22, 40, 0.97) 0%,
      rgba(7, 16, 30, 0.99) 100%
    ) !important;
    border-right: 1px solid rgba(255,255,255,0.06) !important;
    box-shadow: inset -1px 0 0 rgba(255,255,255,0.03) !important;
  }

  /* ── Right options panel — slightly elevated ──────────────── */
  .blockbuilder-options-content,
  .blockbuilder-options {
    background: linear-gradient(
      180deg,
      rgba(14, 30, 56, 0.97) 0%,
      rgba(11, 22, 40, 0.99) 100%
    ) !important;
    border-left: 1px solid rgba(255,255,255,0.06) !important;
    box-shadow: inset 1px 0 0 rgba(255,255,255,0.03) !important;
  }

  /* ── Tab bars — subtle navy divider ──────────────────────── */
  .blockbuilder-options .nav-tabs {
    border-color: rgba(255,255,255,0.06) !important;
  }
  .blockbuilder-options .nav-tabs .nav-link {
    color: #5c7590 !important;
    transition: color 0.15s ease, border-color 0.15s ease !important;
  }
  .blockbuilder-options .nav-tabs .nav-link.active,
  .blockbuilder-options .nav-tabs .nav-link:hover {
    color: #dfe6ef !important;
  }
  .blockbuilder-options .nav-tabs .nav-link.active {
    border-bottom-color: #4d9ef5 !important;
  }

  /* ── Tool cards (content blocks) — glassy hover ──────────── */
  .blockbuilder-content-tool {
    background: rgba(14, 30, 56, 0.5) !important;
    border: 1px solid rgba(255,255,255,0.05) !important;
    border-radius: 8px !important;
    transition: all 0.15s ease !important;
  }
  .blockbuilder-content-tool:hover {
    background: rgba(26, 47, 74, 0.6) !important;
    border-color: rgba(77,158,245,0.2) !important;
    box-shadow: 0 0 12px rgba(77,158,245,0.08) !important;
  }
  .blockbuilder-content-tool svg {
    opacity: 0.6;
  }
  .blockbuilder-content-tool:hover svg {
    opacity: 0.85;
  }

  /* ── Property inputs — deeper inset ──────────────────────── */
  .blockbuilder-options input[type="text"],
  .blockbuilder-options input[type="number"],
  .blockbuilder-options input[type="url"],
  .blockbuilder-options textarea,
  .blockbuilder-options select,
  .blockbuilder-options .form-control {
    background: rgba(4, 11, 22, 0.7) !important;
    border: 1px solid rgba(255,255,255,0.08) !important;
    border-radius: 6px !important;
    color: #b8c5d6 !important;
    transition: border-color 0.15s ease !important;
  }
  .blockbuilder-options input:focus,
  .blockbuilder-options textarea:focus,
  .blockbuilder-options select:focus,
  .blockbuilder-options .form-control:focus {
    border-color: rgba(77,158,245,0.4) !important;
    box-shadow: 0 0 0 2px rgba(77,158,245,0.1) !important;
    outline: none !important;
  }

  /* ── Property labels ─────────────────────────────────────── */
  .blockbuilder-options label,
  .blockbuilder-options .blockbuilder-label-primary {
    color: #8da0b8 !important;
    font-size: 11px !important;
    text-transform: uppercase !important;
    letter-spacing: 0.04em !important;
  }

  /* ── Buttons inside panels ───────────────────────────────── */
  .blockbuilder-options .btn-primary,
  .blockbuilder-options .btn-default {
    border-radius: 6px !important;
    font-size: 12px !important;
    transition: all 0.15s ease !important;
  }

  /* ── Widget overlay on canvas (selected block) ───────────── */
  .blockbuilder-layer.selected {
    outline-color: rgba(77,158,245,0.5) !important;
  }

  /* ── Header bar (above canvas) ───────────────────────────── */
  .blockbuilder-preferences-header {
    background: rgba(11, 22, 40, 0.95) !important;
    border-bottom: 1px solid rgba(255,255,255,0.06) !important;
    box-shadow: 0 1px 0 rgba(255,255,255,0.02) !important;
  }

  /* ── Scrollbars — thin, branded ──────────────────────────── */
  ::-webkit-scrollbar { width: 5px; height: 5px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb {
    background: rgba(77,158,245,0.12);
    border-radius: 3px;
  }
  ::-webkit-scrollbar-thumb:hover {
    background: rgba(77,158,245,0.25);
  }

  /* ── Popover / dropdown menus ────────────────────────────── */
  .dropdown-menu {
    background: rgba(14, 30, 56, 0.97) !important;
    border: 1px solid rgba(255,255,255,0.08) !important;
    border-radius: 8px !important;
    box-shadow: 0 8px 32px rgba(2, 7, 16, 0.6) !important;
  }
  .dropdown-menu .dropdown-item {
    color: #b8c5d6 !important;
  }
  .dropdown-menu .dropdown-item:hover {
    background: rgba(77,158,245,0.1) !important;
    color: #dfe6ef !important;
  }

  /* ── Tooltips ────────────────────────────────────────────── */
  .tooltip-inner {
    background: rgba(14, 30, 56, 0.95) !important;
    border: 1px solid rgba(255,255,255,0.08) !important;
    border-radius: 6px !important;
    font-size: 11px !important;
    color: #b8c5d6 !important;
  }
`;

export interface UnlayerEditorHandle {
  exportHtml: () => Promise<{ html: string; design: object }>;
  loadDesign: (design: object) => void;
  loadHtml: (html: string) => void;
}

interface UnlayerEmailEditorProps {
  className?: string;
  onReady?: () => void;
  initialDesign?: object | null;
  initialHtml?: string | null;
}

export const UnlayerEmailEditor = forwardRef<UnlayerEditorHandle, UnlayerEmailEditorProps>(
  function UnlayerEmailEditor({ className, onReady, initialDesign, initialHtml }, ref) {
    const emailEditorRef = useRef<EditorRef>(null);
    const editorInstanceRef = useRef<any>(null);

    useImperativeHandle(ref, () => ({
      exportHtml: () =>
        new Promise<{ html: string; design: object }>((resolve) => {
          const editor = editorInstanceRef.current;
          if (!editor) return resolve({ html: '', design: {} });
          editor.exportHtml((data: { html: string; design: object }) => resolve(data));
        }),
      loadDesign: (design: object) => editorInstanceRef.current?.loadDesign(design),
      loadHtml: (html: string) => editorInstanceRef.current?.loadDesign(htmlToDesign(html)),
    }));

    const handleEditorReady = useCallback(
      (editor: any) => {
        editorInstanceRef.current = editor;

        if (initialDesign) {
          editor.loadDesign(initialDesign);
        } else if (initialHtml) {
          editor.loadDesign(htmlToDesign(initialHtml));
        }

        onReady?.();
      },
      [initialDesign, initialHtml, onReady]
    );

    return (
      <div className={cn('flex-1 min-h-0 flex flex-col', className)}>
        <ReactEmailEditor
          ref={emailEditorRef}
          onReady={handleEditorReady}
          minHeight="100%"
          options={{
            displayMode: 'email',
            features: {
              textEditor: { spellChecker: true },
            },
            mergeTags: MERGE_TAGS,
            customCSS: [CUSTOM_CSS],
            appearance: {
              theme: DONORLENS_THEME as any,
              panels: {
                tools: {
                  dock: 'left',
                  collapsible: true,
                },
              },
            },
            tools: {
              button: { enabled: true },
              divider: { enabled: true },
              heading: { enabled: true },
              html: { enabled: true },
              image: { enabled: true },
              menu: { enabled: true },
              social: { enabled: true },
              text: { enabled: true },
              timer: { enabled: true },
              video: { enabled: true },
            },
          }}
          style={{ flex: 1, minHeight: 0 }}
        />
      </div>
    );
  }
);

function htmlToDesign(html: string): object {
  return {
    body: {
      id: 'loaded',
      rows: [
        {
          id: 'html-row',
          cells: [1],
          columns: [
            {
              id: 'html-col',
              contents: [
                {
                  id: 'html-content',
                  type: 'html',
                  values: {
                    html,
                    containerPadding: '0px',
                  },
                },
              ],
            },
          ],
        },
      ],
      values: {
        backgroundColor: '#f3f4f6',
        contentWidth: '600px',
        fontFamily: {
          label: 'System',
          value:
            "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
        },
      },
    },
  };
}
