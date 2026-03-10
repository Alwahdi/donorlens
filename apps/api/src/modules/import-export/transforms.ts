import type { ImportFieldDef } from './types.js';

const DATE_FORMATS = [
  { regex: /^\d{4}-\d{2}-\d{2}/, name: 'ISO' },
  { regex: /^\d{1,2}\/\d{1,2}\/\d{4}$/, name: 'MM/DD/YYYY' },
  { regex: /^\d{1,2}-\d{1,2}-\d{4}$/, name: 'DD-MM-YYYY' },
  { regex: /^\d{1,2}\.\d{1,2}\.\d{4}$/, name: 'DD.MM.YYYY' },
  { regex: /^[A-Za-z]+ \d{1,2},?\s*\d{4}$/, name: 'Month D, YYYY' },
  { regex: /^\d{1,2} [A-Za-z]+ \d{4}$/, name: 'D Month YYYY' },
] as const;

const MONTHS: Record<string, number> = {
  january: 0,
  february: 1,
  march: 2,
  april: 3,
  may: 4,
  june: 5,
  july: 6,
  august: 7,
  september: 8,
  october: 9,
  november: 10,
  december: 11,
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

const PREFIXES = new Set(['mr', 'mrs', 'ms', 'dr', 'prof', 'rev', 'sir', 'hon']);
const SUFFIXES = new Set(['jr', 'sr', 'ii', 'iii', 'iv', 'md', 'phd', 'esq', 'dds', 'dvm']);

export function parseFlexibleDate(value: string): Date | null {
  if (!value || !value.trim()) return null;
  const v = value.trim();

  // ISO or standard parseable
  const direct = new Date(v);
  if (!isNaN(direct.getTime()) && v.match(/^\d{4}-/)) return direct;

  // MM/DD/YYYY
  const slashMatch = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slashMatch) {
    const d = new Date(+slashMatch[3]!, +slashMatch[1]! - 1, +slashMatch[2]!);
    return isNaN(d.getTime()) ? null : d;
  }

  // DD-MM-YYYY
  const dashMatch = v.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (dashMatch) {
    const d = new Date(+dashMatch[3]!, +dashMatch[2]! - 1, +dashMatch[1]!);
    return isNaN(d.getTime()) ? null : d;
  }

  // DD.MM.YYYY
  const dotMatch = v.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (dotMatch) {
    const d = new Date(+dotMatch[3]!, +dotMatch[2]! - 1, +dotMatch[1]!);
    return isNaN(d.getTime()) ? null : d;
  }

  // "March 5, 2024" or "March 5 2024"
  const namedMatch = v.match(/^([A-Za-z]+)\s+(\d{1,2}),?\s*(\d{4})$/);
  if (namedMatch) {
    const month = MONTHS[namedMatch[1]!.toLowerCase()];
    if (month !== undefined) {
      const d = new Date(+namedMatch[3]!, month, +namedMatch[2]!);
      return isNaN(d.getTime()) ? null : d;
    }
  }

  // "5 March 2024"
  const namedMatch2 = v.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (namedMatch2) {
    const month = MONTHS[namedMatch2[2]!.toLowerCase()];
    if (month !== undefined) {
      const d = new Date(+namedMatch2[3]!, month, +namedMatch2[1]!);
      return isNaN(d.getTime()) ? null : d;
    }
  }

  // Fallback to native parser
  const fallback = new Date(v);
  return isNaN(fallback.getTime()) ? null : fallback;
}

export function detectDateFormat(samples: string[]): string | null {
  const valid = samples.filter((s) => s && s.trim());
  if (valid.length === 0) return null;

  const counts: Record<string, number> = {};
  for (const s of valid.slice(0, 20)) {
    for (const fmt of DATE_FORMATS) {
      if (fmt.regex.test(s.trim())) {
        counts[fmt.name] = (counts[fmt.name] || 0) + 1;
        break;
      }
    }
  }

  let best: string | null = null;
  let max = 0;
  for (const [name, count] of Object.entries(counts)) {
    if (count > max) {
      max = count;
      best = name;
    }
  }
  return best;
}

export function parseCurrency(value: string): number | null {
  if (!value || !value.trim()) return null;
  let v = value.trim();

  // Remove currency symbols/codes
  v = v
    .replace(/^[A-Z]{3}\s+/i, '')
    .replace(/^[$\u20AC\u00A3\u00A5\u20B9]+/, '')
    .trim();

  // Detect EU format: "1.234,56" — dots as thousands, comma as decimal
  if (/^\d{1,3}(\.\d{3})*(,\d{1,2})?$/.test(v)) {
    v = v.replace(/\./g, '').replace(',', '.');
  } else {
    // Standard: remove commas as thousands separators
    v = v.replace(/,/g, '');
  }

  // Remove trailing non-digit chars
  v = v.replace(/[^0-9.-]/g, '');

  const n = parseFloat(v);
  return isNaN(n) ? null : n;
}

export function splitFullName(value: string): { firstName: string; lastName: string } | null {
  if (!value || !value.trim()) return null;
  let v = value.trim();

  // "Last, First" format
  if (v.includes(',')) {
    const [last, ...rest] = v.split(',').map((s) => s.trim());
    let first = rest.join(' ').trim();

    // Strip suffixes from first name part
    const firstParts = first.split(/\s+/);
    const cleaned = firstParts.filter((p) => !SUFFIXES.has(p.toLowerCase().replace(/[.,]/g, '')));
    first = cleaned.join(' ');

    return { firstName: first || '', lastName: last || '' };
  }

  const parts = v.split(/\s+/);
  if (parts.length === 0) return null;

  // Strip prefix
  if (parts.length > 1 && PREFIXES.has(parts[0]!.toLowerCase().replace(/[.,]/g, ''))) {
    parts.shift();
  }

  // Strip suffix
  if (
    parts.length > 1 &&
    SUFFIXES.has(parts[parts.length - 1]!.toLowerCase().replace(/[.,]/g, ''))
  ) {
    parts.pop();
  }

  if (parts.length === 1) return { firstName: parts[0]!, lastName: '' };
  if (parts.length === 2) return { firstName: parts[0]!, lastName: parts[1]! };

  // Multi-part: first word = first name, rest = last name
  return { firstName: parts[0]!, lastName: parts.slice(1).join(' ') };
}

export function normalizePhone(value: string): string | null {
  if (!value || !value.trim()) return null;
  const v = value.trim();

  // Keep leading + and digits only
  const hasPlus = v.startsWith('+');
  const digits = v.replace(/[^\d]/g, '');
  if (!digits) return null;

  return hasPlus ? `+${digits}` : digits;
}

export function applyFieldTransform(value: string, fieldDef: ImportFieldDef): string {
  if (!value || value.trim() === '') return value;

  switch (fieldDef.type) {
    case 'date': {
      const d = parseFlexibleDate(value);
      return d ? d.toISOString() : value;
    }
    case 'number': {
      const n = parseCurrency(value);
      return n !== null ? String(n) : value;
    }
    default:
      break;
  }

  if (fieldDef.key === 'phone') {
    const p = normalizePhone(value);
    return p ?? value;
  }

  return value;
}
