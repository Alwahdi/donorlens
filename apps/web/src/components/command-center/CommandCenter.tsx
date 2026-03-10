'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@dl/ui/components/ui/scroll-area';
import {
  Terminal,
  Pin,
  PinOff,
  X,
  Clock,
  Sparkles,
  ArrowRight,
  CornerDownLeft,
  Loader2,
} from 'lucide-react';
import { useCommandRegistry, useCommandSearch } from './useCommandRegistry';
import { CATEGORY_CONFIG, type Command } from './types';

const HISTORY_KEY = 'dl-cmd-history';
const PINNED_KEY = 'dl-cmd-pinned';
const MAX_HISTORY = 20;

interface HistoryEntry {
  commandId: string;
  timestamp: number;
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback;
  } catch {
    return fallback;
  }
}

export function CommandCenter() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const { allStatic, providers } = useCommandRegistry();

  const [input, setInput] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [activeCommand, setActiveCommand] = useState<Command | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [pinned, setPinned] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const { commands: suggestions, isSearching } = useCommandSearch(input);

  // Hydrate from localStorage
  useEffect(() => {
    setHistory(loadJson<HistoryEntry[]>(HISTORY_KEY, []));
    setPinned(loadJson<string[]>(PINNED_KEY, []));
    setHydrated(true);
    inputRef.current?.focus();
  }, []);

  // Reset selection when suggestions change
  useEffect(() => {
    setSelectedIndex(0);
  }, [suggestions.length]);

  // Global "/" to focus
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
        return;
      if (e.key === '/') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  const executeCommand = useCallback(
    (cmd: Command) => {
      // Record in history
      setHistory((prev) => {
        const next = [
          { commandId: cmd.id, timestamp: Date.now() },
          ...prev.filter((h) => h.commandId !== cmd.id),
        ].slice(0, MAX_HISTORY);
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
        return next;
      });

      // Execute
      if (cmd.execute) {
        cmd.execute();
      }
      if (cmd.href) {
        router.push(cmd.href);
      } else {
        // Show inline result
        setActiveCommand(cmd);
      }
      setInput('');
    },
    [router]
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (suggestions.length > 0 && suggestions[selectedIndex]) {
        executeCommand(suggestions[selectedIndex]);
      }
    } else if (e.key === 'Escape') {
      if (input) {
        setInput('');
      } else if (activeCommand) {
        setActiveCommand(null);
      }
    }
  };

  const togglePin = (commandId: string) => {
    setPinned((prev) => {
      const next = prev.includes(commandId)
        ? prev.filter((id) => id !== commandId)
        : [...prev, commandId];
      localStorage.setItem(PINNED_KEY, JSON.stringify(next));
      return next;
    });
  };

  const clearHistory = () => {
    setHistory([]);
    localStorage.setItem(HISTORY_KEY, '[]');
  };

  // Resolve history/pinned IDs to commands
  const resolveCommand = (id: string) => allStatic.find((c) => c.id === id);
  const pinnedCommands = pinned.map(resolveCommand).filter(Boolean) as Command[];
  const recentCommands = history
    .map((h) => resolveCommand(h.commandId))
    .filter(Boolean) as Command[];

  // Group static commands by category for the browse view
  const createCommands = allStatic.filter((c) => c.category === 'create');
  const actionCommands = allStatic.filter((c) => c.category === 'action');

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Command Input */}
      <div className="shrink-0 border-b border-border/40 bg-card/50 px-6 py-4">
        <div className="relative mx-auto max-w-3xl">
          <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-background px-4 py-2.5 shadow-sm transition-all focus-within:border-primary/40 focus-within:shadow-md focus-within:shadow-primary/5">
            <Terminal className="h-4 w-4 shrink-0 text-primary/60" />
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type a command... donors, create task, john smith, import"
              className="flex-1 bg-transparent text-[14px] font-medium placeholder:text-muted-foreground/50 focus:outline-none"
              autoComplete="off"
              spellCheck={false}
            />
            {isSearching && (
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-muted-foreground/40" />
            )}
            {input && (
              <button
                onClick={() => setInput('')}
                className="text-muted-foreground/40 hover:text-muted-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            <kbd className="hidden rounded border border-border/60 bg-muted/50 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline-flex">
              /
            </kbd>
          </div>

          {/* Suggestions dropdown */}
          {suggestions.length > 0 && input.trim() && (
            <div className="absolute left-0 right-0 top-full z-50 mt-1.5 max-h-[400px] overflow-y-auto rounded-xl border border-border/60 bg-background p-1 shadow-lg">
              {suggestions.slice(0, 12).map((cmd, i) => {
                const catCfg = CATEGORY_CONFIG[cmd.category];
                return (
                  <button
                    key={cmd.id}
                    onClick={() => executeCommand(cmd)}
                    onMouseEnter={() => setSelectedIndex(i)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors',
                      i === selectedIndex
                        ? 'bg-primary/10 text-foreground'
                        : 'text-muted-foreground hover:bg-muted/50'
                    )}
                  >
                    <cmd.icon className="h-4 w-4 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-medium truncate">{cmd.label}</p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {cmd.description}
                      </p>
                    </div>
                    <span
                      className={cn(
                        'rounded-md px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider',
                        catCfg.bgColor,
                        catCfg.color
                      )}
                    >
                      {catCfg.label}
                    </span>
                    {i === selectedIndex && (
                      <CornerDownLeft className="h-3 w-3 shrink-0 text-muted-foreground/50" />
                    )}
                  </button>
                );
              })}
              {isSearching && (
                <div className="flex items-center gap-2 px-3 py-2 text-[11px] text-muted-foreground">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Searching...
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Main content area */}
      <div className="flex flex-1 min-h-0">
        {/* Results / Browse area */}
        <div className="flex-1 min-h-0 min-w-0">
          <ScrollArea className="h-full">
            <div className="mx-auto max-w-3xl px-6 py-6">
              {activeCommand?.render ? (
                activeCommand.render()
              ) : (
                <div className="space-y-8">
                  {/* Create */}
                  {createCommands.length > 0 && (
                    <section>
                      <h3 className="mb-3 text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground/70">
                        Create
                      </h3>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {createCommands.map((cmd) => (
                          <button
                            key={cmd.id}
                            onClick={() => executeCommand(cmd)}
                            className="group flex items-center gap-2.5 rounded-lg border border-border/40 bg-card px-3 py-2.5 text-left transition-all hover:border-emerald-500/30 hover:bg-emerald-500/5"
                          >
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10">
                              <cmd.icon className="h-4 w-4 text-emerald-500" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-[12px] font-medium text-muted-foreground group-hover:text-foreground truncate">
                                {cmd.label}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Actions */}
                  {actionCommands.length > 0 && (
                    <section>
                      <h3 className="mb-3 text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground/70">
                        Actions
                      </h3>
                      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        {actionCommands.map((cmd) => (
                          <button
                            key={cmd.id}
                            onClick={() => executeCommand(cmd)}
                            className="group flex items-center gap-3 rounded-lg border border-border/40 bg-card px-3 py-2.5 text-left transition-all hover:border-amber-500/30 hover:bg-amber-500/5"
                          >
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/10">
                              <cmd.icon className="h-4 w-4 text-amber-500" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-[13px] font-medium text-foreground/80 group-hover:text-foreground truncate">
                                {cmd.label}
                              </p>
                              <p className="text-[11px] text-muted-foreground truncate">
                                {cmd.description}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Donix escalation */}
                  <section>
                    <button
                      onClick={() => router.push('/dashboard/streams')}
                      className="group flex w-full items-center gap-3 rounded-xl border border-dashed border-primary/20 bg-primary/5 px-4 py-3.5 text-left transition-all hover:border-primary/40 hover:bg-primary/10"
                    >
                      <Sparkles className="h-5 w-5 text-primary/60 group-hover:text-primary" />
                      <div className="flex-1">
                        <p className="text-[13px] font-medium text-foreground/80">
                          Need something more complex?
                        </p>
                        <p className="text-[12px] text-muted-foreground">
                          Ask Donix for analysis, recommendations, or multi-step workflows
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 text-primary/40 group-hover:text-primary/70" />
                    </button>
                  </section>
                </div>
              )}
            </div>
          </ScrollArea>
        </div>

        {/* Right sidebar */}
        <div className="hidden w-[240px] shrink-0 border-l border-border/40 lg:block">
          <ScrollArea className="h-full">
            <div className="p-4 space-y-6">
              {/* Pinned */}
              {hydrated && pinnedCommands.length > 0 && (
                <section>
                  <h4 className="mb-2 text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground/70">
                    Pinned
                  </h4>
                  <div className="space-y-0.5">
                    {pinnedCommands.map((cmd) => (
                      <div key={cmd.id} className="group flex items-center">
                        <button
                          onClick={() => executeCommand(cmd)}
                          className="flex flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-muted/50"
                        >
                          <Pin className="h-3 w-3 shrink-0 text-primary/50" />
                          <span className="text-[12px] font-medium text-muted-foreground group-hover:text-foreground truncate">
                            {cmd.label}
                          </span>
                        </button>
                        <button
                          onClick={() => togglePin(cmd.id)}
                          className="invisible rounded p-1 text-muted-foreground/40 hover:text-muted-foreground group-hover:visible"
                        >
                          <PinOff className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Recent */}
              {hydrated && recentCommands.length > 0 && (
                <section>
                  <div className="mb-2 flex items-center justify-between">
                    <h4 className="text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground/70">
                      Recent
                    </h4>
                    <button
                      onClick={clearHistory}
                      className="text-[10px] text-muted-foreground/40 hover:text-muted-foreground"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="space-y-0.5">
                    {recentCommands.slice(0, 10).map((cmd) => (
                      <div key={cmd.id} className="group flex items-center">
                        <button
                          onClick={() => executeCommand(cmd)}
                          className="flex flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-muted/50"
                        >
                          <Clock className="h-3 w-3 shrink-0 text-muted-foreground/30" />
                          <span className="text-[12px] text-muted-foreground group-hover:text-foreground truncate">
                            {cmd.label}
                          </span>
                        </button>
                        <button
                          onClick={() => togglePin(cmd.id)}
                          className={cn(
                            'invisible rounded p-1 hover:text-primary group-hover:visible',
                            pinned.includes(cmd.id) ? 'text-primary/50' : 'text-muted-foreground/40'
                          )}
                        >
                          <Pin className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Providers legend */}
              <section>
                <h4 className="mb-2 text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground/70">
                  Modules
                </h4>
                <div className="space-y-1">
                  {providers.map((p) => {
                    const count = allStatic.filter((c) => c.providerId === p.id).length;
                    return (
                      <div
                        key={p.id}
                        className="flex items-center gap-2 text-[11px] text-muted-foreground/60"
                      >
                        <p.icon className="h-3 w-3" />
                        <span>{p.name}</span>
                        <span className="ml-auto tabular-nums">{count}</span>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Shortcuts */}
              <section>
                <h4 className="mb-2 text-[11px] font-medium uppercase tracking-[0.06em] text-muted-foreground/70">
                  Shortcuts
                </h4>
                <div className="space-y-1.5 text-[11px] text-muted-foreground/60">
                  <div className="flex items-center justify-between">
                    <span>Focus input</span>
                    <kbd className="rounded border border-border/40 px-1 font-mono text-[10px]">
                      /
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Navigate</span>
                    <div className="flex gap-0.5">
                      <kbd className="rounded border border-border/40 px-1 font-mono text-[10px]">
                        ↑
                      </kbd>
                      <kbd className="rounded border border-border/40 px-1 font-mono text-[10px]">
                        ↓
                      </kbd>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Execute</span>
                    <kbd className="rounded border border-border/40 px-1 font-mono text-[10px]">
                      ↵
                    </kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Clear / Back</span>
                    <kbd className="rounded border border-border/40 px-1 font-mono text-[10px]">
                      Esc
                    </kbd>
                  </div>
                </div>
              </section>
            </div>
          </ScrollArea>
        </div>
      </div>
    </div>
  );
}
