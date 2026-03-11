'use client';

import { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Command } from 'cmdk';
import { Dialog, DialogContent, DialogTitle } from '@dl/ui/components/ui/dialog';
import { Badge } from '@dl/ui/components/ui/badge';
import { cn } from '@/lib/utils';
import { useCommandPalette } from './command-palette-provider';
import { createCommandActions } from './command-actions';
import { CommandAction, CommandSection, RecentItem } from './types';
import { Clock, Search, Users, Megaphone, Calendar, CreditCard } from 'lucide-react';
import { AgentDots } from '@/components/ui/agent-loader';
import { searchApi, type SearchResultItem } from '@dl/api';
import { useActionDeps } from '@/lib/actions';

const RECENT_ITEMS_KEY = 'dl-command-palette-recent';
const MAX_RECENT_ITEMS = 5;
const SEARCH_DEBOUNCE_MS = 200;
const MIN_SEARCH_LENGTH = 2;

const TYPE_ICONS: Record<string, typeof Users> = {
  contacts: Users,
  campaigns: Megaphone,
  donations: CreditCard,
};

const TYPE_LABELS: Record<string, string> = {
  contacts: 'Contacts',
  campaigns: 'Campaigns',
  donations: 'Donations',
};

export function CommandPalette() {
  const { open, setOpen } = useCommandPalette();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [recentItems, setRecentItems] = useState<RecentItem[]>([]);
  const [searchResults, setSearchResults] = useState<Record<string, SearchResultItem[]>>({});
  const [isSearching, setIsSearching] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const stored = localStorage.getItem(RECENT_ITEMS_KEY);
    if (stored) {
      try {
        setRecentItems(JSON.parse(stored));
      } catch {}
    }
  }, []);

  useEffect(() => {
    if (!open) {
      setSearch('');
      setSearchResults({});
      setIsSearching(false);
    }
  }, [open]);

  const actionDeps = useActionDeps();
  const actions = useMemo(() => createCommandActions(router, actionDeps), [router, actionDeps]);

  const performSearch = useCallback(async (query: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsSearching(true);
    try {
      const result = await searchApi.search({ q: query, limit: 5 });

      if (controller.signal.aborted) return;

      const grouped: Record<string, SearchResultItem[]> = {};
      for (const type of ['contacts', 'campaigns', 'donations'] as const) {
        if (result[type].length > 0) {
          grouped[type] = result[type];
        }
      }
      setSearchResults(grouped);
    } catch {
      if (!controller.signal.aborted) {
        setSearchResults({});
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsSearching(false);
      }
    }
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (search.length < MIN_SEARCH_LENGTH) {
      setSearchResults({});
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    debounceRef.current = setTimeout(() => {
      performSearch(search);
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [search, performSearch]);

  const addToRecent = (item: { id: string; label: string; icon: typeof Users }) => {
    const newRecent: RecentItem[] = [
      {
        id: item.id,
        label: item.label,
        href: '',
        icon: item.icon,
        timestamp: Date.now(),
      },
      ...recentItems.filter((r) => r.id !== item.id),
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

  const handleResultSelect = (result: SearchResultItem) => {
    router.push(result.url);
    const icon = TYPE_ICONS[result.type] ?? Search;
    addToRecent({ id: result.id, label: result.title, icon });
    setOpen(false);
    setSearch('');
  };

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

  const hasCommandResults =
    filteredActions.actions.length > 0 || filteredActions.navigation.length > 0;
  const hasSearchResults = Object.keys(searchResults).length > 0;
  const hasRecentItems = recentItems.length > 0 && !search;
  const hasAnyResults = hasCommandResults || hasSearchResults || hasRecentItems;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="overflow-hidden p-0 max-w-2xl">
        <DialogTitle className="sr-only">Command Palette</DialogTitle>
        <Command
          shouldFilter={false}
          className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group]:not([hidden])_~[cmdk-group]]:pt-0 [&_[cmdk-group]]:px-2 [&_[cmdk-input-wrapper]_svg]:h-5 [&_[cmdk-input-wrapper]_svg]:w-5 [&_[cmdk-input]]:h-12 [&_[cmdk-item]]:px-2 [&_[cmdk-item]]:py-3 [&_[cmdk-item]_svg]:h-5 [&_[cmdk-item]_svg]:w-5"
        >
          {/* Search Input */}
          <div className="flex items-center border-b px-3">
            {isSearching ? (
              <AgentDots size="sm" />
            ) : (
              <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
            )}
            <Command.Input
              placeholder="Search donors, campaigns, donations..."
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
            {!hasAnyResults && !isSearching && search.length >= MIN_SEARCH_LENGTH && (
              <div className="py-6 text-center text-sm text-muted-foreground">
                No results found for &ldquo;{search}&rdquo;
              </div>
            )}

            {/* Searching hint for short queries */}
            {search.length > 0 && search.length < MIN_SEARCH_LENGTH && !hasCommandResults && (
              <div className="py-6 text-center text-sm text-muted-foreground">
                Type at least {MIN_SEARCH_LENGTH} characters to search...
              </div>
            )}

            {/* Full-text search results grouped by type */}
            {Object.entries(searchResults).map(([type, results]) => {
              const Icon = TYPE_ICONS[type] ?? Search;
              const label = TYPE_LABELS[type] ?? type;
              return (
                <Command.Group key={type} heading={label}>
                  {results.map((result) => (
                    <Command.Item
                      key={result.id}
                      value={`${type}-${result.id}`}
                      onSelect={() => handleResultSelect(result)}
                      className="flex items-center gap-3 rounded-md px-3 py-2 text-sm cursor-pointer aria-selected:bg-accent aria-selected:text-accent-foreground"
                    >
                      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <div className="flex-1 min-w-0">
                        <div className="font-medium truncate">{result.title}</div>
                        <div className="text-xs text-muted-foreground truncate">
                          {result.subtitle}
                        </div>
                      </div>
                    </Command.Item>
                  ))}
                </Command.Group>
              );
            })}

            {/* Recent Items */}
            {!search && recentItems.length > 0 && (
              <Command.Group heading="Recent">
                {recentItems.map((item) => {
                  const action = actions.find((a) => a.id === item.id);
                  const Icon = action?.icon ?? (typeof item.icon === 'function' ? item.icon : null);
                  return (
                    <Command.Item
                      key={`recent-${item.id}`}
                      value={`recent-${item.id}`}
                      onSelect={() => {
                        if (action) handleSelect(action);
                      }}
                      className="flex items-center gap-3 rounded-md px-3 py-2 text-sm cursor-pointer aria-selected:bg-accent aria-selected:text-accent-foreground"
                    >
                      <Clock className="h-4 w-4 opacity-50" />
                      {Icon && <Icon className="h-4 w-4" />}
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
                      value={action.id}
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
                      value={action.id}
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
