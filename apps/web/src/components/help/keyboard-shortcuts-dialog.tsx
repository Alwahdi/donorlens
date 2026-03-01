'use client';

import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@dl/ui/components/ui/dialog';
import { Badge } from '@dl/ui/components/ui/badge';
import { Separator } from '@dl/ui/components/ui/separator';
import { GLOBAL_SHORTCUTS, type ShortcutDef } from '@/hooks/useGlobalShortcuts';
import { isMac } from '@dl/ui/components/ui';

const CATEGORY_LABELS: Record<ShortcutDef['category'], string> = {
  ui: 'Interface',
  actions: 'Quick Actions',
  navigation: 'Navigation',
};

const CATEGORY_ORDER: ShortcutDef['category'][] = ['ui', 'actions', 'navigation'];

function KbdBadge({ keys }: { keys: string }) {
  return (
    <div className="flex items-center gap-0.5">
      {keys.split(' ').map((key, i) => (
        <span key={i} className="flex items-center gap-0.5">
          {i > 0 && <span className="text-xs text-muted-foreground mx-0.5">then</span>}
          <kbd className="inline-flex items-center rounded border border-border bg-muted px-1.5 py-0.5 text-xs font-mono font-medium text-foreground shadow-sm">
            {key}
          </kbd>
        </span>
      ))}
    </div>
  );
}

interface KeyboardShortcutsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function KeyboardShortcutsDialog({ open, onOpenChange }: KeyboardShortcutsDialogProps) {
  const mac = isMac();

  const grouped = CATEGORY_ORDER.map((category) => ({
    category,
    label: CATEGORY_LABELS[category],
    shortcuts: GLOBAL_SHORTCUTS.filter((s) => s.category === category),
  }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Keyboard Shortcuts</DialogTitle>
        </DialogHeader>

        <div className="space-y-6 mt-2">
          {grouped.map(({ category, label, shortcuts }, groupIndex) => (
            <div key={category}>
              {groupIndex > 0 && <Separator className="mb-6" />}
              <div className="mb-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {label}
                </span>
              </div>
              <div className="space-y-3">
                {shortcuts.map((shortcut) => (
                  <div key={shortcut.id} className="flex items-center justify-between gap-4">
                    <span className="text-sm text-foreground">{shortcut.description}</span>
                    <KbdBadge keys={mac ? shortcut.displayMac : shortcut.displayWin} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 pt-4 border-t">
          <p className="text-xs text-muted-foreground text-center">
            Press{' '}
            <kbd className="inline-flex items-center rounded border border-border bg-muted px-1.5 py-0.5 text-xs font-mono">
              ?
            </kbd>{' '}
            anytime to show this panel
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
