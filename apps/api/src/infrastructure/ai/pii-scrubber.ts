/**
 * PII Scrubber
 *
 * Detects and replaces sensitive data with indexed placeholders before
 * sending content to LLM providers. Supports round-trip rehydration.
 */

// ── Types ────────────────────────────────────────────────────────────────────

export type PlaceholderMap = Map<string, string>;

export interface ScrubResult {
  scrubbed: string;
  map: PlaceholderMap;
}

// ── Patterns ─────────────────────────────────────────────────────────────────

interface PiiPattern {
  category: string;
  regex: RegExp;
}

const PII_PATTERNS: PiiPattern[] = [
  // SSN: 123-45-6789 or 123 45 6789
  { category: 'SSN', regex: /\b\d{3}[-\s]\d{2}[-\s]\d{4}\b/g },

  // Credit cards: 13-19 digits with optional spaces/dashes (Luhn validated separately)
  { category: 'CARD', regex: /\b(?:\d[ -]*?){13,19}\b/g },

  // EIN: 12-3456789
  { category: 'EIN', regex: /\b\d{2}-\d{7}\b/g },

  // Bank routing: 9-digit number (typically starts with 0-3)
  { category: 'BANK', regex: /\b[0-3]\d{8}\b/g },

  // Email addresses (must come before address to avoid overlap)
  { category: 'EMAIL', regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },

  // US phone numbers: (555) 123-4567, 555-123-4567, +1 555 123 4567, 555.123.4567
  // Requires at least one separator (dash/dot/space/parens) to avoid matching bare digit runs
  {
    category: 'PHONE',
    regex: /(?:\+?1[-.\s])?(?:\(\d{3}\)|\d{3})[-.\s]\d{3}[-.\s]\d{4}\b/g,
  },

  // US street addresses: "123 Main St", "456 Oak Avenue, Apt 2B"
  // Requires the number to be preceded by start-of-string or whitespace (not a decimal point)
  {
    category: 'ADDRESS',
    regex:
      /(?:^|(?<=\s))\d{1,6}\s+(?:[A-Z][a-zA-Z]*\s+){1,4}(?:St(?:reet)?|Ave(?:nue)?|Blvd|Boulevard|Dr(?:ive)?|Ln|Lane|Rd|Road|Way|Ct|Court|Pl(?:ace)?|Pkwy|Parkway|Cir(?:cle)?|Terr?(?:ace)?)\b(?:[.,]?\s*(?:Apt|Suite|Ste|Unit|#)\s*\w+)?/gi,
  },
];

// ── Luhn Check (for credit card validation) ──────────────────────────────────

function passesLuhn(digits: string): boolean {
  const nums = digits.replace(/\D/g, '');
  if (nums.length < 13 || nums.length > 19) return false;

  let sum = 0;
  let alternate = false;
  for (let i = nums.length - 1; i >= 0; i--) {
    let n = parseInt(nums[i]!, 10);
    if (alternate) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alternate = !alternate;
  }
  return sum % 10 === 0;
}

// ── Core Scrub/Rehydrate ─────────────────────────────────────────────────────

export function scrub(text: string): ScrubResult {
  const map: PlaceholderMap = new Map();
  const counters: Record<string, number> = {};
  // Track replaced ranges to avoid double-replacing overlapping matches
  const replacedRanges: Array<[number, number]> = [];

  // Collect all matches with their positions first
  const matches: Array<{
    category: string;
    start: number;
    end: number;
    original: string;
  }> = [];

  for (const pattern of PII_PATTERNS) {
    const regex = new RegExp(pattern.regex.source, pattern.regex.flags);
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      const original = match[0];

      // Validate credit cards with Luhn
      if (pattern.category === 'CARD' && !passesLuhn(original)) continue;

      // Skip bank routing numbers that are too short or look like zip codes
      if (pattern.category === 'BANK') {
        const digits = original.replace(/\D/g, '');
        if (digits.length !== 9) continue;
      }

      matches.push({
        category: pattern.category,
        start: match.index,
        end: match.index + original.length,
        original,
      });
    }
  }

  // Sort by start position (left-to-right for deterministic ordering)
  matches.sort((a, b) => a.start - b.start);

  // Build result string with replacements
  let result = '';
  let lastEnd = 0;

  for (const m of matches) {
    // Skip if this match overlaps with an already-replaced range
    if (replacedRanges.some(([s, e]) => m.start < e && m.end > s)) continue;

    const category = m.category;
    counters[category] = (counters[category] ?? 0) + 1;
    const placeholder = `[${category}_${counters[category]}]`;

    map.set(placeholder, m.original);
    replacedRanges.push([m.start, m.end]);

    result += text.slice(lastEnd, m.start) + placeholder;
    lastEnd = m.end;
  }

  result += text.slice(lastEnd);

  return { scrubbed: result, map };
}

export function rehydrate(text: string, map: PlaceholderMap): string {
  let result = text;
  for (const [placeholder, original] of map) {
    result = result.replace(placeholder, original);
  }
  return result;
}

// ── Deep Object Scrubbing ────────────────────────────────────────────────────

export function scrubContext(context: Record<string, unknown>): {
  scrubbed: Record<string, unknown>;
  map: PlaceholderMap;
} {
  const combinedMap: PlaceholderMap = new Map();
  const globalCounters: Record<string, number> = {};

  function scrubValue(value: unknown): unknown {
    if (typeof value === 'string') {
      const { scrubbed, map } = scrub(value);
      // Re-index placeholders to be globally unique
      let reindexed = scrubbed;
      for (const [placeholder, original] of map) {
        const category = placeholder.replace(/\[(\w+)_\d+\]/, '$1');
        globalCounters[category] = (globalCounters[category] ?? 0) + 1;
        const globalPlaceholder = `[${category}_${globalCounters[category]}]`;
        reindexed = reindexed.replace(placeholder, globalPlaceholder);
        combinedMap.set(globalPlaceholder, original);
      }
      return reindexed;
    }
    if (Array.isArray(value)) {
      return value.map(scrubValue);
    }
    if (value !== null && typeof value === 'object') {
      return scrubDeep(value as Record<string, unknown>);
    }
    return value;
  }

  function scrubDeep(obj: Record<string, unknown>): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(obj)) {
      result[key] = scrubValue(val);
    }
    return result;
  }

  return { scrubbed: scrubDeep(context), map: combinedMap };
}

// ── Buffered Rehydration for SSE Streams ─────────────────────────────────────

const PLACEHOLDER_PREFIX_REGEX = /\[[A-Z_]*$/;
const MAX_BUFFER_SIZE = 30;

export function createStreamRehydrator(map: PlaceholderMap) {
  let buffer = '';

  return {
    push(chunk: string): string {
      buffer += chunk;

      // Check if the buffer tail might be a partial placeholder
      const prefixMatch = buffer.match(PLACEHOLDER_PREFIX_REGEX);
      if (prefixMatch && buffer.length < MAX_BUFFER_SIZE) {
        // Hold the potential prefix, flush everything before it
        const flushable = buffer.slice(0, prefixMatch.index!);
        buffer = buffer.slice(prefixMatch.index!);
        return rehydrate(flushable, map);
      }

      // No partial placeholder — flush entire buffer
      const flushed = rehydrate(buffer, map);
      buffer = '';
      return flushed;
    },

    flush(): string {
      const flushed = rehydrate(buffer, map);
      buffer = '';
      return flushed;
    },
  };
}
