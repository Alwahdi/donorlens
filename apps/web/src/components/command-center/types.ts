import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

// ---------------------------------------------------------------------------
// Core types
// ---------------------------------------------------------------------------

export type CommandCategory = 'create' | 'action' | 'search';

export interface Command {
  /** Unique ID — providers should namespace: "donors:all", "donors:create" */
  id: string;
  label: string;
  description: string;
  icon: LucideIcon;
  category: CommandCategory;
  /** Search keywords beyond the label */
  keywords: string[];
  /** Route to navigate to when executed (simple navigation commands) */
  href?: string;
  /** For commands that need custom inline rendering */
  render?: () => ReactNode;
  /** Run arbitrary side-effects (open sheet, trigger API call, etc.) */
  execute?: () => void;
  /** Provider that owns this command */
  providerId: string;
  /** Relevance boost — higher = shown first within same match score */
  priority?: number;
  /** Optional metadata for the results renderer */
  meta?: Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Provider interface — each module implements this
// ---------------------------------------------------------------------------

export interface CommandProvider {
  /** Unique provider ID, e.g. "donors", "donations", "tools" */
  id: string;
  /** Human-readable name shown in UI sections */
  name: string;
  /** Icon for the provider section */
  icon: LucideIcon;
  /**
   * Static commands — always available, no network call.
   * Called once when the provider is registered.
   */
  getStaticCommands(): Command[];
  /**
   * Dynamic search — called when the user types, can hit APIs.
   * Return commands based on query (e.g., search donors by name).
   * Return empty array if not applicable.
   * The registry debounces this automatically.
   */
  searchCommands?(query: string, signal: AbortSignal): Promise<Command[]>;
}

// ---------------------------------------------------------------------------
// Match result — internal to the registry
// ---------------------------------------------------------------------------

export interface CommandMatch {
  command: Command;
  score: number;
}

// ---------------------------------------------------------------------------
// Category display config
// ---------------------------------------------------------------------------

export const CATEGORY_CONFIG: Record<
  CommandCategory,
  { label: string; color: string; bgColor: string }
> = {
  create: {
    label: 'Create',
    color: 'text-emerald-600 dark:text-emerald-400',
    bgColor: 'bg-emerald-500/10',
  },
  action: {
    label: 'Action',
    color: 'text-amber-600 dark:text-amber-400',
    bgColor: 'bg-amber-500/10',
  },
  search: {
    label: 'Result',
    color: 'text-violet-600 dark:text-violet-400',
    bgColor: 'bg-violet-500/10',
  },
};
