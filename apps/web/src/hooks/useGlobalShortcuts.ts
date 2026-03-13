'use client';

import { useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { matchesShortcut, isMac } from '@dl/ui/components/ui';
import { useCommandPalette } from '@/components/command-palette/command-palette-provider';

export interface ShortcutDef {
  id: string;
  description: string;
  shortcut: string; // e.g. "mod+k", "mod+n", "/"
  displayMac: string;
  displayWin: string;
  category: 'navigation' | 'actions' | 'ui';
}

// Registry of all global shortcuts (for display in help dialog)
export const GLOBAL_SHORTCUTS: ShortcutDef[] = [
  {
    id: 'command-palette',
    description: 'Open command palette',
    shortcut: 'mod+k',
    displayMac: '⌘K',
    displayWin: 'Ctrl+K',
    category: 'ui',
  },
  {
    id: 'new-donation',
    description: 'New donation',
    shortcut: 'mod+shift+d',
    displayMac: '⌘⇧D',
    displayWin: 'Ctrl+Shift+D',
    category: 'actions',
  },
  {
    id: 'search',
    description: 'Focus search',
    shortcut: '/',
    displayMac: '/',
    displayWin: '/',
    category: 'ui',
  },
  {
    id: 'toggle-sidebar',
    description: 'Toggle sidebar',
    shortcut: '[',
    displayMac: '[',
    displayWin: '[',
    category: 'ui',
  },
  {
    id: 'keyboard-help',
    description: 'Show keyboard shortcuts',
    shortcut: '?',
    displayMac: '?',
    displayWin: '?',
    category: 'ui',
  },
  {
    id: 'go-dashboard',
    description: 'Go to Dashboard',
    shortcut: 'g d',
    displayMac: 'G then D',
    displayWin: 'G then D',
    category: 'navigation',
  },
  {
    id: 'go-donors',
    description: 'Go to Donors',
    shortcut: 'g o',
    displayMac: 'G then O',
    displayWin: 'G then O',
    category: 'navigation',
  },
  {
    id: 'go-donations',
    description: 'Go to Donations',
    shortcut: 'g n',
    displayMac: 'G then N',
    displayWin: 'G then N',
    category: 'navigation',
  },
];

function isInputFocused(): boolean {
  const target = document.activeElement as HTMLElement | null;
  if (!target) return false;
  return (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.isContentEditable ||
    target.closest('[role="dialog"]') !== null
  );
}

export function useGlobalShortcuts(onShowHelp: () => void) {
  const { toggle: toggleCommandPalette } = useCommandPalette();
  const router = useRouter();

  // Track "g" prefix for two-key navigation sequences
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // Never intercept if something is focused
      if (isInputFocused()) return;

      // Cmd+K — command palette (also handled by provider, but keep here for consistency)
      if (matchesShortcut(e, 'mod+k')) {
        e.preventDefault();
        toggleCommandPalette();
        return;
      }

      // Cmd+Shift+D — new donation
      if (matchesShortcut(e, 'mod+shift+d')) {
        e.preventDefault();
        router.push('/dashboard/donations/new');
        toast.success('Opening new donation form');
        return;
      }

      // / — focus search (find any search input on page)
      if (e.key === '/') {
        e.preventDefault();
        const searchInput = document.querySelector<HTMLInputElement>(
          'input[placeholder*="Search"], input[type="search"], [data-search-input]'
        );
        if (searchInput) {
          searchInput.focus();
          searchInput.select();
        } else {
          toggleCommandPalette();
        }
        return;
      }

      // ? — show keyboard shortcuts
      if (e.key === '?' && !e.shiftKey) {
        e.preventDefault();
        onShowHelp();
        return;
      }

      // Navigation shortcuts (g + key)
      if (e.key === 'g') {
        // We handle this via a sequential listener below
      }
    },
    [toggleCommandPalette, router, onShowHelp]
  );

  useEffect(() => {
    let awaitingSecondKey = false;
    let sequenceTimer: ReturnType<typeof setTimeout> | null = null;

    const handleKeyDownWithSequence = (e: KeyboardEvent) => {
      if (isInputFocused()) {
        awaitingSecondKey = false;
        return;
      }

      if (awaitingSecondKey) {
        awaitingSecondKey = false;
        if (sequenceTimer) {
          clearTimeout(sequenceTimer);
          sequenceTimer = null;
        }
        switch (e.key.toLowerCase()) {
          case 'd':
            e.preventDefault();
            router.push('/dashboard');
            return;
          case 'o':
            e.preventDefault();
            router.push('/dashboard/donors');
            return;
          case 'n':
            e.preventDefault();
            router.push('/dashboard/donations');
            return;
          case 'c':
            e.preventDefault();
            router.push('/dashboard/campaigns');
            return;
          case 'e':
            e.preventDefault();
            router.push('/dashboard/events');
            return;
          case 'r':
            e.preventDefault();
            router.push('/dashboard/reports');
            return;
        }
        return;
      }

      if (e.key === 'g' && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
        awaitingSecondKey = true;
        sequenceTimer = setTimeout(() => {
          awaitingSecondKey = false;
          sequenceTimer = null;
        }, 1000);
        return;
      }

      handleKeyDown(e);
    };

    document.addEventListener('keydown', handleKeyDownWithSequence);
    return () => {
      document.removeEventListener('keydown', handleKeyDownWithSequence);
      if (sequenceTimer) clearTimeout(sequenceTimer);
    };
  }, [handleKeyDown, router]);
}
