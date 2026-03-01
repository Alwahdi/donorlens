// ---------------------------------------------------------------------------
// Platform detection
// ---------------------------------------------------------------------------

export function isMac(): boolean {
  if (typeof navigator === 'undefined') return false;
  return navigator.platform?.toLowerCase().includes('mac') ?? false;
}

// ---------------------------------------------------------------------------
// Modifier key detection
// ---------------------------------------------------------------------------

export function isModKey(event: KeyboardEvent | React.KeyboardEvent): boolean {
  return isMac() ? event.metaKey : event.ctrlKey;
}

export function isShiftKey(event: KeyboardEvent | React.KeyboardEvent): boolean {
  return event.shiftKey;
}

// ---------------------------------------------------------------------------
// Key constants
// ---------------------------------------------------------------------------

export const KEYS = {
  ARROW_UP: 'ArrowUp',
  ARROW_DOWN: 'ArrowDown',
  ARROW_LEFT: 'ArrowLeft',
  ARROW_RIGHT: 'ArrowRight',
  ENTER: 'Enter',
  ESCAPE: 'Escape',
  SPACE: ' ',
  TAB: 'Tab',
  HOME: 'Home',
  END: 'End',
  PAGE_UP: 'PageUp',
  PAGE_DOWN: 'PageDown',
  DELETE: 'Delete',
  BACKSPACE: 'Backspace',
  A: 'a',
  C: 'c',
  F: 'f',
  K: 'k',
  Z: 'z',
  Y: 'y',
} as const;

// ---------------------------------------------------------------------------
// Shortcut string helpers
// ---------------------------------------------------------------------------

import type React from 'react';

export function formatShortcut(shortcut: string): string {
  const mod = isMac() ? '⌘' : 'Ctrl';
  return shortcut
    .replace('mod', mod)
    .replace('shift', '⇧')
    .replace('alt', isMac() ? '⌥' : 'Alt')
    .replace('+', ' + ');
}

export function matchesShortcut(
  event: KeyboardEvent | React.KeyboardEvent,
  shortcut: string
): boolean {
  const parts = shortcut
    .toLowerCase()
    .split('+')
    .map((p) => p.trim());
  const key = parts[parts.length - 1];

  const needsMod = parts.includes('mod');
  const needsShift = parts.includes('shift');
  const needsAlt = parts.includes('alt');

  if (needsMod && !isModKey(event)) return false;
  if (needsShift && !event.shiftKey) return false;
  if (needsAlt && !event.altKey) return false;
  if (event.key.toLowerCase() !== key) return false;

  return true;
}
