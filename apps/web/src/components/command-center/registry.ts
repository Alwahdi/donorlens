import type { Command, CommandMatch, CommandProvider } from './types';

// ---------------------------------------------------------------------------
// Scoring — fuzzy match a query against a command
// ---------------------------------------------------------------------------

function scoreCommand(cmd: Command, query: string): number {
  const q = query.toLowerCase();
  const label = cmd.label.toLowerCase();
  const allText = [label, ...cmd.keywords.map((k) => k.toLowerCase())];

  // Exact label match
  if (label === q) return 100 + (cmd.priority ?? 0);
  // Keyword exact
  if (cmd.keywords.some((k) => k.toLowerCase() === q)) return 95 + (cmd.priority ?? 0);
  // Label starts with
  if (label.startsWith(q)) return 80 + (cmd.priority ?? 0);
  // Keyword starts with
  if (cmd.keywords.some((k) => k.toLowerCase().startsWith(q))) return 75 + (cmd.priority ?? 0);
  // Label contains
  if (label.includes(q)) return 60 + (cmd.priority ?? 0);
  // Keyword contains
  if (allText.some((t) => t.includes(q))) return 50 + (cmd.priority ?? 0);

  // Multi-word: all words present somewhere
  const words = q.split(/\s+/).filter(Boolean);
  if (words.length > 1) {
    const joined = allText.join(' ');
    const matchedCount = words.filter((w) => joined.includes(w)).length;
    if (matchedCount === words.length) return 65 + (cmd.priority ?? 0);
    if (matchedCount > 0) return 30 * (matchedCount / words.length) + (cmd.priority ?? 0);
  }

  return 0;
}

// ---------------------------------------------------------------------------
// CommandRegistry — singleton aggregator
// ---------------------------------------------------------------------------

class CommandRegistry {
  private providers = new Map<string, CommandProvider>();
  private staticCache = new Map<string, Command[]>();
  private listeners = new Set<() => void>();

  // Cached snapshots for useSyncExternalStore (must return same ref until data changes)
  private _providersSnapshot: CommandProvider[] = [];
  private _allStaticSnapshot: Command[] = [];

  register(provider: CommandProvider): () => void {
    this.providers.set(provider.id, provider);
    this.staticCache.set(provider.id, provider.getStaticCommands());
    this.rebuildSnapshots();
    this.notify();
    return () => {
      this.providers.delete(provider.id);
      this.staticCache.delete(provider.id);
      this.rebuildSnapshots();
      this.notify();
    };
  }

  private rebuildSnapshots() {
    this._providersSnapshot = Array.from(this.providers.values());
    const all: Command[] = [];
    for (const cmds of this.staticCache.values()) {
      all.push(...cmds);
    }
    this._allStaticSnapshot = all;
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Get all static commands across all providers (cached ref) */
  getAllStaticCommands(): Command[] {
    return this._allStaticSnapshot;
  }

  /** Get static commands for a specific provider */
  getProviderCommands(providerId: string): Command[] {
    return this.staticCache.get(providerId) ?? [];
  }

  /** Get all registered providers (cached ref) */
  getProviders(): CommandProvider[] {
    return this._providersSnapshot;
  }

  /** Search static commands synchronously */
  searchStatic(query: string, limit = 15): CommandMatch[] {
    if (!query.trim()) return [];
    const q = query.trim();
    const matches: CommandMatch[] = [];

    for (const cmds of this.staticCache.values()) {
      for (const cmd of cmds) {
        const score = scoreCommand(cmd, q);
        if (score > 0) matches.push({ command: cmd, score });
      }
    }

    return matches.sort((a, b) => b.score - a.score).slice(0, limit);
  }

  /** Search dynamic commands from all providers (async, debounced externally) */
  async searchDynamic(query: string, signal: AbortSignal): Promise<CommandMatch[]> {
    if (!query.trim()) return [];

    const promises: Promise<Command[]>[] = [];
    for (const provider of this.providers.values()) {
      if (provider.searchCommands) {
        promises.push(provider.searchCommands(query, signal).catch(() => []));
      }
    }

    const results = await Promise.all(promises);
    const matches: CommandMatch[] = [];
    for (const commands of results) {
      for (const cmd of commands) {
        // Dynamic results get a base score of 70 (below exact static matches, above partial)
        matches.push({ command: cmd, score: 70 + (cmd.priority ?? 0) });
      }
    }

    return matches.sort((a, b) => b.score - a.score);
  }
}

// Singleton
export const registry = new CommandRegistry();
