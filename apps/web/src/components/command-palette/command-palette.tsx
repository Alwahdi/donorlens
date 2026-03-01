'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Command } from 'cmdk';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogTitle } from '@dl/ui/components/ui/dialog';
import { Badge } from '@dl/ui/components/ui/badge';
import { cn } from '@/lib/utils';
import { useCommandPalette } from './command-palette-provider';
import { createCommandActions } from './command-actions';
import { CommandAction, CommandSection, RecentItem } from './types';
import { Clock, Search } from 'lucide-react';

const RECENT_ITEMS_KEY = 'dl-command-palette-recent';
const MAX_RECENT_ITEMS = 5;

export function CommandPalette() {
  const { open, setOpen } = useCommandPalette();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [recentItems, setRecentItems] = useState<RecentItem[]>([]);

  // Load recent items from localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const stored = localStorage.getItem(RECENT_ITEMS_KEY);
    if (stored) {
      try {
        setRecentItems(JSON.parse(stored));
      } catch (e) {
        // Ignore parse errors
      }
    }
  }, []);

  // Create command actions with router
  const actions = useMemo(() => createCommandActions(router), [router]);

  // Add item to recent items
  const addToRecent = (action: CommandAction) => {
    if (action.section !== 'navigation') return; // Only track navigation

    const newRecent: RecentItem[] = [
      {
        id: action.id,
        label: action.label,
        href: '', // We don't store href in actions, but it's inferred
        icon: action.icon,
        timestamp: Date.now(),
      },
      ...recentItems.filter((item) => item.id !== action.id),
    ].slice(0, MAX_RECENT_ITEMS);

    setRecentItems(newRecent);
    localStorage.setItem(RECENT_ITEMS_KEY, JSON.stringify(newRecent));
  };

  const handleSelect = (action: CommandAction) => {
    action.onSelect();
    addToRecent(action);
    setOpen(false);
    setSearch('');
  };

  // Group actions by section
  const groupedActions = useMemo(() => {
    const groups: Record<CommandSection, CommandAction[]> = {
      actions: [],
      navigation: [],
      search: [],
      recent: [],
    };

    actions.forEach((action) => {
      groups[action.section].push(action);
    });

    return groups;
  }, [actions]);

  // Filter actions based on search
  const filteredActions = useMemo(() => {
    if (!search) return groupedActions;

    const searchLower = search.toLowerCase();
    const filtered: Record<CommandSection, CommandAction[]> = {
      actions: [],
      navigation: [],
      search: [],
      recent: [],
    };

    actions.forEach((action) => {
      const matchesLabel = action.label.toLowerCase().includes(searchLower);
      const matchesDescription = action.description?.toLowerCase().includes(searchLower);
      const matchesKeywords = action.keywords.some((keyword) =>
        keyword.toLowerCase().includes(searchLower)
      );

      if (matchesLabel || matchesDescription || matchesKeywords) {
        filtered[action.section].push(action);
      }
    });

    return filtered;
  }, [search, actions, groupedActions]);

  const hasResults =
    filteredActions.actions.length > 0 ||
    filteredActions.navigation.length > 0 ||
    (recentItems.length > 0 && !search);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="overflow-hidden p-0 max-w-2xl">
        <DialogTitle className="sr-only">Command Palette</DialogTitle>
        <Command className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group]:not([hidden])_~[cmdk-group]]:pt-0 [&_[cmdk-group]]:px-2 [&_[cmdk-input-wrapper]_svg]:h-5 [&_[cmdk-input-wrapper]_svg]:w-5 [&_[cmdk-input]]:h-12 [&_[cmdk-item]]:px-2 [&_[cmdk-item]]:py-3 [&_[cmdk-item]_svg]:h-5 [&_[cmdk-item]_svg]:w-5">
          {/* Search Input */}
          <div className="flex items-center border-b px-3">
            <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
            <Command.Input
              placeholder="Type a command or search..."
              value={search}
              onValueChange={setSearch}
              className="flex h-12 w-full rounded-md bg-transparent py-3 text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50"
            />
            <Badge variant="outline" size="sm" className="ml-2 shrink-0">
              ESC
            </Badge>
          </div>

          {/* Command List */}
          <Command.List className="max-h-[400px] overflow-y-auto overflow-x-hidden">
            {/* Empty State */}
            {!hasResults && (
              <Command.Empty className="py-6 text-center text-sm text-muted-foreground">
                No results found.
              </Command.Empty>
            )}

            {/* Recent Items - Only show when no search */}
            {!search && recentItems.length > 0 && (
              <Command.Group heading="Recent">
                {recentItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Command.Item
                      key={item.id}
                      value={item.label}
                      onSelect={() => {
                        const action = actions.find((a) => a.id === item.id);
                        if (action) handleSelect(action);
                      }}
                      className="flex items-center gap-3 rounded-md px-3 py-2 text-sm cursor-pointer aria-selected:bg-accent aria-selected:text-accent-foreground"
                    >
                      <Clock className="h-4 w-4 opacity-50" />
                      <Icon className="h-4 w-4" />
                      <span className="flex-1">{item.label}</span>
                    </Command.Item>
                  );
                })}
              </Command.Group>
            )}

            {/* Quick Actions */}
            {filteredActions.actions.length > 0 && (
              <Command.Group heading="Quick Actions">
                {filteredActions.actions.map((action) => {
                  const Icon = action.icon;
                  return (
                    <Command.Item
                      key={action.id}
                      value={action.label}
                      keywords={action.keywords}
                      onSelect={() => handleSelect(action)}
                      className="flex items-center gap-3 rounded-md px-3 py-2 text-sm cursor-pointer aria-selected:bg-accent aria-selected:text-accent-foreground"
                    >
                      <Icon className="h-4 w-4" />
                      <div className="flex-1">
                        <div className="font-medium">{action.label}</div>
                        {action.description && (
                          <div className="text-xs text-muted-foreground">{action.description}</div>
                        )}
                      </div>
                      {action.shortcut && (
                        <Badge variant="outline" size="sm">
                          {action.shortcut}
                        </Badge>
                      )}
                    </Command.Item>
                  );
                })}
              </Command.Group>
            )}

            {/* Navigation */}
            {filteredActions.navigation.length > 0 && (
              <Command.Group heading="Navigate">
                {filteredActions.navigation.map((action) => {
                  const Icon = action.icon;
                  return (
                    <Command.Item
                      key={action.id}
                      value={action.label}
                      keywords={action.keywords}
                      onSelect={() => handleSelect(action)}
                      className="flex items-center gap-3 rounded-md px-3 py-2 text-sm cursor-pointer aria-selected:bg-accent aria-selected:text-accent-foreground"
                    >
                      <Icon className="h-4 w-4" />
                      <div className="flex-1">
                        <div className="font-medium">{action.label}</div>
                        {action.description && (
                          <div className="text-xs text-muted-foreground">{action.description}</div>
                        )}
                      </div>
                    </Command.Item>
                  );
                })}
              </Command.Group>
            )}
          </Command.List>

          {/* Footer */}
          <div className="border-t px-3 py-2 text-xs text-muted-foreground flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1">
                <Badge variant="outline" size="sm">
                  ↑↓
                </Badge>
                <span>Navigate</span>
              </div>
              <div className="flex items-center gap-1">
                <Badge variant="outline" size="sm">
                  ↵
                </Badge>
                <span>Select</span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Badge variant="outline" size="sm">
                ⌘K
              </Badge>
              <span>Toggle</span>
            </div>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
