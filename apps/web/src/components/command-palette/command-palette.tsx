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
import {
  Clock,
  Search,
  Users,
  Megaphone,
  Calendar,
  DollarSign,
} from 'lucide-react';
import { AgentDots } from '@/components/ui/agent-loader';
import { donorApi, campaignApi, eventApi } from '@dl/api';
import { useActionDeps } from '@/lib/actions';

const RECENT_ITEMS_KEY = 'dl-command-palette-recent';
const MAX_RECENT_ITEMS = 5;
const SEARCH_DEBOUNCE_MS = 300;
const MIN_SEARCH_LENGTH = 2;

interface SearchResult {
  id: string;
  label: string;
  description: string;
  href: string;
  icon: typeof Users;
  category: string;
}

export function CommandPalette() {
  const { open, setOpen } = useCommandPalette();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [recentItems, setRecentItems] = useState<RecentItem[]>([]);
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Load recent items from localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const stored = localStorage.getItem(RECENT_ITEMS_KEY);
    if (stored) {
      try {
        setRecentItems(JSON.parse(stored));
      } catch {
        // Ignore parse errors
      }
    }
  }, []);

  // Reset search when closed
  useEffect(() => {
    if (!open) {
      setSearch('');
      setSearchResults([]);
      setIsSearching(false);
    }
  }, [open]);

  // Create command actions with router and action deps
  const actionDeps = useActionDeps();
  const actions = useMemo(() => createCommandActions(router, actionDeps), [router, actionDeps]);

  // Debounced live search
  const performSearch = useCallback(async (query: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsSearching(true);
    try {
      const [donors, campaigns, events] = await Promise.allSettled([
        donorApi.list({ search: query, limit: 5 }),
        campaignApi.list({ search: query, limit: 5 }),
        eventApi.list({ search: query, limit: 5 }),
      ]);

      if (controller.signal.aborted) return;

      const results: SearchResult[] = [];

      if (donors.status === 'fulfilled') {
        for (const d of donors.value.slice(0, 5)) {
          const name = [d.firstName, d.lastName].filter(Boolean).join(' ') || d.email || 'Unknown';
          results.push({
            id: `donor-${d.id}`,
            label: name,
            description: d.email || 'Donor',
            href: `/dashboard/donors/${d.id}`,
            icon: Users,
            category: 'Donors',
          });
        }
      }

      if (campaigns.status === 'fulfilled') {
        for (const c of campaigns.value.slice(0, 5)) {
          results.push({
            id: `campaign-${c.id}`,
            label: c.name,
            description: c.status ? `${c.status} campaign` : 'Campaign',
            href: `/dashboard/campaigns/${c.id}`,
            icon: Megaphone,
            category: 'Campaigns',
          });
        }
      }

      if (events.status === 'fulfilled') {
        for (const e of events.value.slice(0, 5)) {
          results.push({
            id: `event-${e.id}`,
            label: e.name,
            description: e.status ? `${e.status} event` : 'Event',
            href: `/dashboard/events/${e.id}`,
            icon: Calendar,
            category: 'Events',
          });
        }
      }

      setSearchResults(results);
    } catch {
      if (!controller.signal.aborted) {
        setSearchResults([]);
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsSearching(false);
      }
    }
  }, []);

  // Trigger debounced search on query change
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (search.length < MIN_SEARCH_LENGTH) {
      setSearchResults([]);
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

  // Add item to recent items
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

  const handleResultSelect = (result: SearchResult) => {
    router.push(result.href);
    addToRecent(result);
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

  // Group search results by category
  const groupedResults = useMemo(() => {
    const groups: Record<string, SearchResult[]> = {};
    for (const result of searchResults) {
      if (!groups[result.category]) groups[result.category] = [];
      groups[result.category].push(result);
    }
    return groups;
  }, [searchResults]);

  const hasCommandResults =
    filteredActions.actions.length > 0 || filteredActions.navigation.length > 0;
  const hasSearchResults = searchResults.length > 0;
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
              placeholder="Search donors, campaigns, events..."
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
                No results found for "{search}"
              </div>
            )}

            {/* Searching hint for short queries */}
            {search.length > 0 && search.length < MIN_SEARCH_LENGTH && !hasCommandResults && (
              <div className="py-6 text-center text-sm text-muted-foreground">
                Type at least {MIN_SEARCH_LENGTH} characters to search...
              </div>
            )}

            {/* Search Results from API */}
            {Object.entries(groupedResults).map(([category, results]) => (
              <Command.Group key={category} heading={category}>
                {results.map((result) => {
                  const Icon = result.icon;
                  return (
                    <Command.Item
                      key={result.id}
                      value={result.id}
                      onSelect={() => handleResultSelect(result)}
                      className="flex items-center gap-3 rounded-md px-3 py-2 text-sm cursor-pointer aria-selected:bg-accent aria-selected:text-accent-foreground"
                    >
                      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <div className="flex-1 min-w-0">
                        <div className="font-medium truncate">{result.label}</div>
                        <div className="text-xs text-muted-foreground truncate">
                          {result.description}
                        </div>
                      </div>
                    </Command.Item>
                  );
                })}
              </Command.Group>
            ))}

            {/* Recent Items - Only show when no search */}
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
