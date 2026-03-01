// ---------------------------------------------------------------------------
// Tokenize a search query into individual terms
// ---------------------------------------------------------------------------

export function tokenizeSearch(query: string): string[] {
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter((token) => token.length > 0);
}

// ---------------------------------------------------------------------------
// Check if a value matches all search tokens
// ---------------------------------------------------------------------------

export function matchesAllTokens(value: string, tokens: string[]): boolean {
  const lower = value.toLowerCase();
  return tokens.every((token) => lower.includes(token));
}

// ---------------------------------------------------------------------------
// Simple fuzzy match: checks if characters appear in order
// ---------------------------------------------------------------------------

export function fuzzyMatch(text: string, query: string): boolean {
  const lower = text.toLowerCase();
  const search = query.toLowerCase();
  let searchIdx = 0;
  for (let i = 0; i < lower.length && searchIdx < search.length; i++) {
    if (lower[i] === search[searchIdx]) {
      searchIdx++;
    }
  }
  return searchIdx === search.length;
}

// ---------------------------------------------------------------------------
// Find highlight ranges in text for a search query
// ---------------------------------------------------------------------------

export interface HighlightRange {
  start: number;
  end: number;
}

export function findHighlightRanges(text: string, query: string): HighlightRange[] {
  if (!query || !text) return [];

  const ranges: HighlightRange[] = [];
  const tokens = tokenizeSearch(query);
  const lowerText = text.toLowerCase();

  for (const token of tokens) {
    let startIndex = 0;
    while (startIndex < lowerText.length) {
      const index = lowerText.indexOf(token, startIndex);
      if (index === -1) break;
      ranges.push({ start: index, end: index + token.length });
      startIndex = index + 1;
    }
  }

  // Sort and merge overlapping ranges
  ranges.sort((a, b) => a.start - b.start);
  const merged: HighlightRange[] = [];
  for (const range of ranges) {
    const last = merged[merged.length - 1];
    if (last && range.start <= last.end) {
      last.end = Math.max(last.end, range.end);
    } else {
      merged.push({ ...range });
    }
  }

  return merged;
}

// ---------------------------------------------------------------------------
// Split text into highlighted and non-highlighted segments
// ---------------------------------------------------------------------------

export interface TextSegment {
  text: string;
  highlighted: boolean;
}

export function splitTextByHighlights(text: string, query: string): TextSegment[] {
  const ranges = findHighlightRanges(text, query);
  if (ranges.length === 0) return [{ text, highlighted: false }];

  const segments: TextSegment[] = [];
  let lastEnd = 0;

  for (const range of ranges) {
    if (range.start > lastEnd) {
      segments.push({ text: text.slice(lastEnd, range.start), highlighted: false });
    }
    segments.push({ text: text.slice(range.start, range.end), highlighted: true });
    lastEnd = range.end;
  }

  if (lastEnd < text.length) {
    segments.push({ text: text.slice(lastEnd), highlighted: false });
  }

  return segments;
}
