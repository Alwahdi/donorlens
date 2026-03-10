'use client';

import { useState, useEffect, useRef, useCallback, useSyncExternalStore } from 'react';
import { registry } from './registry';
import {
  donorProvider,
  fundraisingProvider,
  engageProvider,
  operationsProvider,
} from './providers';
import type { Command, CommandMatch } from './types';

// Register all built-in providers once
let initialized = false;
function ensureProviders() {
  if (initialized) return;
  initialized = true;
  registry.register(donorProvider);
  registry.register(fundraisingProvider);
  registry.register(engageProvider);
  registry.register(operationsProvider);
}

export function useCommandRegistry() {
  ensureProviders();

  const providers = useSyncExternalStore(
    (cb) => registry.subscribe(cb),
    () => registry.getProviders(),
    () => registry.getProviders()
  );

  const allStatic = useSyncExternalStore(
    (cb) => registry.subscribe(cb),
    () => registry.getAllStaticCommands(),
    () => registry.getAllStaticCommands()
  );

  return { registry, providers, allStatic };
}

const DEBOUNCE_MS = 200;

export function useCommandSearch(query: string) {
  ensureProviders();

  const [staticResults, setStaticResults] = useState<CommandMatch[]>([]);
  const [dynamicResults, setDynamicResults] = useState<CommandMatch[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();

  // Static search — synchronous, instant
  useEffect(() => {
    setStaticResults(registry.searchStatic(query));
  }, [query]);

  // Dynamic search — debounced, async
  useEffect(() => {
    // Cancel previous
    abortRef.current?.abort();
    clearTimeout(timerRef.current);

    if (!query.trim() || query.trim().length < 2) {
      setDynamicResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    timerRef.current = setTimeout(async () => {
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const results = await registry.searchDynamic(query, controller.signal);
        if (!controller.signal.aborted) {
          setDynamicResults(results);
        }
      } catch {
        // aborted or error — ignore
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, DEBOUNCE_MS);

    return () => {
      abortRef.current?.abort();
      clearTimeout(timerRef.current);
    };
  }, [query]);

  // Merge and dedupe by ID, sorted by score
  const merged: CommandMatch[] = [];
  const seen = new Set<string>();

  for (const match of [...staticResults, ...dynamicResults].sort((a, b) => b.score - a.score)) {
    if (!seen.has(match.command.id)) {
      seen.add(match.command.id);
      merged.push(match);
    }
  }

  return {
    results: merged,
    commands: merged.map((m) => m.command),
    isSearching,
  };
}
