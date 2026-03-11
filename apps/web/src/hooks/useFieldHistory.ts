'use client';

import { useCallback, useRef, useSyncExternalStore } from 'react';

const STORAGE_KEY = 'dl:field-history';
const MAX_ENTRIES_PER_FIELD = 20;
const MAX_FIELDS = 100;

type FieldHistoryStore = Record<string, string[]>;

let memoryCache: FieldHistoryStore | null = null;
let listeners = new Set<() => void>();

function getStore(): FieldHistoryStore {
  if (memoryCache) return memoryCache;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    memoryCache = raw ? JSON.parse(raw) : {};
  } catch {
    memoryCache = {};
  }
  return memoryCache!;
}

function persistStore(store: FieldHistoryStore) {
  memoryCache = store;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // localStorage full — silently ignore
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return getStore();
}

const EMPTY_STORE: FieldHistoryStore = {};
function getServerSnapshot(): FieldHistoryStore {
  return EMPTY_STORE;
}

export function useFieldHistory(fieldKey: string) {
  const store = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const entries = store[fieldKey] ?? [];

  const record = useCallback(
    (value: string) => {
      const trimmed = value.trim();
      if (!trimmed || trimmed.length < 2) return;

      const current = { ...getStore() };
      const list = current[fieldKey] ?? [];

      // Move to front (MRU) — deduplicate case-insensitively
      const filtered = list.filter((v) => v.toLowerCase() !== trimmed.toLowerCase());
      filtered.unshift(trimmed);

      // Cap per-field entries
      current[fieldKey] = filtered.slice(0, MAX_ENTRIES_PER_FIELD);

      // Cap total fields
      const keys = Object.keys(current);
      if (keys.length > MAX_FIELDS) {
        delete current[keys[keys.length - 1]!];
      }

      persistStore(current);
    },
    [fieldKey]
  );

  const suggest = useCallback(
    (query: string, extraSuggestions?: string[]): string[] => {
      const q = query.toLowerCase().trim();
      const pool = [...entries];

      // Merge extra suggestions (from API data etc.) without duplicates
      if (extraSuggestions) {
        const existing = new Set(pool.map((v) => v.toLowerCase()));
        for (const s of extraSuggestions) {
          if (!existing.has(s.toLowerCase())) {
            pool.push(s);
          }
        }
      }

      if (!q) return pool.slice(0, 8);

      // Score: prefix match > word-boundary match > contains
      const scored = pool
        .map((value) => {
          const lower = value.toLowerCase();
          if (lower === q) return null; // exact match — no need to suggest
          let score = 0;
          if (lower.startsWith(q)) score = 3;
          else if (lower.split(/[\s,._-]/).some((w) => w.startsWith(q))) score = 2;
          else if (lower.includes(q)) score = 1;
          return score > 0 ? { value, score } : null;
        })
        .filter(Boolean) as { value: string; score: number }[];

      scored.sort((a, b) => b.score - a.score);
      return scored.slice(0, 8).map((s) => s.value);
    },
    [entries]
  );

  return { entries, record, suggest };
}

/**
 * Records multiple field values at once (call on form submit).
 * fieldKey format: "form:fieldName" e.g. "donor:city", "donation:amount"
 */
export function recordFieldValues(values: Record<string, string | undefined>) {
  const current = { ...getStore() };

  for (const [key, value] of Object.entries(values)) {
    const trimmed = value?.trim();
    if (!trimmed || trimmed.length < 2) continue;

    const list = current[key] ?? [];
    const filtered = list.filter((v) => v.toLowerCase() !== trimmed.toLowerCase());
    filtered.unshift(trimmed);
    current[key] = filtered.slice(0, MAX_ENTRIES_PER_FIELD);
  }

  persistStore(current);
}
