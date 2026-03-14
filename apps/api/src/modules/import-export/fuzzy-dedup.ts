import Fuse from 'fuse.js';
import type { ImportEntityType } from './types.js';

export interface FuzzyMatch {
  rowIndex: number;
  matchedRowIndex: number;
  score: number;
  matchedFields: string[];
}

export interface FuzzyDedupConfig {
  enabled: boolean;
  threshold: number; // 0-1, lower = stricter match (default 0.3)
  fields: string[]; // fields to compare (e.g., ['firstName', 'lastName', 'email'])
}

export interface FuzzyDedupResult {
  duplicateGroups: FuzzyMatch[][];
  totalDuplicates: number;
}

const DEFAULT_THRESHOLD = 0.3;
const MAX_RESULTS_PER_ITEM = 5;

const ENTITY_DEDUP_FIELDS: Record<ImportEntityType, string[]> = {
  contacts: ['firstName', 'lastName', 'email', 'phone'],
  donations: ['contactEmail', 'amount', 'donationDate'],
  campaigns: ['name'],
  events: ['name', 'startDate'],
};

export function getDefaultDedupFields(entityType: ImportEntityType): string[] {
  return ENTITY_DEDUP_FIELDS[entityType] ?? [];
}

function buildSearchKey(row: Record<string, any>, fields: string[]): string {
  return fields
    .map((f) => (row[f] ?? '').toString().trim().toLowerCase())
    .filter(Boolean)
    .join(' ');
}

export function detectFuzzyDuplicates(
  rows: Record<string, any>[],
  config: FuzzyDedupConfig
): FuzzyDedupResult {
  if (!config.enabled || rows.length === 0 || config.fields.length === 0) {
    return { duplicateGroups: [], totalDuplicates: 0 };
  }

  const threshold = config.threshold ?? DEFAULT_THRESHOLD;
  const fields = config.fields;

  // Build indexed entries with composite search keys
  const entries = rows.map((row, index) => ({
    index,
    searchKey: buildSearchKey(row, fields),
    fieldValues: Object.fromEntries(fields.map((f) => [f, (row[f] ?? '').toString().trim()])),
  }));

  const fuse = new Fuse(entries, {
    keys: ['searchKey'],
    threshold,
    includeScore: true,
    ignoreLocation: true,
    minMatchCharLength: 2,
  });

  const seen = new Set<number>();
  const groups: FuzzyMatch[][] = [];

  for (const entry of entries) {
    if (seen.has(entry.index)) continue;

    const results = fuse.search(entry.searchKey, { limit: MAX_RESULTS_PER_ITEM + 1 });

    // Filter to actual duplicates (not self, within threshold)
    const matches: FuzzyMatch[] = [];
    for (const result of results) {
      if (result.item.index === entry.index) continue;
      if (seen.has(result.item.index)) continue;

      const score = result.score ?? 1;
      if (score > threshold) continue;

      // Determine which fields matched
      const matchedFields = fields.filter((f) => {
        const a = entry.fieldValues[f]?.toLowerCase() ?? '';
        const b = result.item.fieldValues[f]?.toLowerCase() ?? '';
        if (!a || !b) return false;
        return levenshteinSimilarity(a, b) >= 1 - threshold;
      });

      if (matchedFields.length > 0) {
        matches.push({
          rowIndex: entry.index,
          matchedRowIndex: result.item.index,
          score,
          matchedFields,
        });
      }
    }

    if (matches.length > 0) {
      seen.add(entry.index);
      for (const m of matches) {
        seen.add(m.matchedRowIndex);
      }
      groups.push(matches);
    }
  }

  return {
    duplicateGroups: groups,
    totalDuplicates: groups.reduce((sum, g) => sum + g.length, 0),
  };
}

function levenshteinSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - levenshteinDistance(a, b) / maxLen;
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;

  // Use single-row optimization for memory efficiency
  const prev = new Array(n + 1);
  const curr = new Array(n + 1);

  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j]! + 1, // deletion
        curr[j - 1]! + 1, // insertion
        prev[j - 1]! + cost // substitution
      );
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }

  return prev[n]!;
}
