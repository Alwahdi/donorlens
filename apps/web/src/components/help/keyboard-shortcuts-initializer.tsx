'use client';

import { useState } from 'react';
import { useGlobalShortcuts } from '@/hooks/useGlobalShortcuts';
import { KeyboardShortcutsDialog } from './keyboard-shortcuts-dialog';

export function KeyboardShortcutsInitializer() {
  const [helpOpen, setHelpOpen] = useState(false);

  useGlobalShortcuts(() => setHelpOpen(true));

  return <KeyboardShortcutsDialog open={helpOpen} onOpenChange={setHelpOpen} />;
}
