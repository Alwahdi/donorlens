'use client';

import { useState, useCallback } from 'react';

// ---------------------------------------------------------------------------
// (16) cmdk integration hook
// ---------------------------------------------------------------------------

export interface CommandPaletteItem {
  id: string;
  label: string;
  group?: string;
  shortcut?: string;
  onSelect: () => void;
}

export interface UseCommandPaletteOptions {
  enabled?: boolean;
  items?: CommandPaletteItem[];
}

export interface UseCommandPaletteReturn {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
  items: CommandPaletteItem[];
  registerItem: (item: CommandPaletteItem) => void;
  unregisterItem: (id: string) => void;
}

export function useCommandPalette(options: UseCommandPaletteOptions = {}): UseCommandPaletteReturn {
  const { enabled = false } = options;
  const [isOpen, setIsOpen] = useState(false);
  const [items, setItems] = useState<CommandPaletteItem[]>(options.items ?? []);

  const open = useCallback(() => {
    if (enabled) setIsOpen(true);
  }, [enabled]);

  const close = useCallback(() => setIsOpen(false), []);

  const toggle = useCallback(() => {
    if (enabled) setIsOpen((prev) => !prev);
  }, [enabled]);

  const registerItem = useCallback((item: CommandPaletteItem) => {
    setItems((prev) => [...prev.filter((i) => i.id !== item.id), item]);
  }, []);

  const unregisterItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  return { isOpen, open, close, toggle, items, registerItem, unregisterItem };
}
