import type { ParsedFileData } from '../types.js';

/**
 * Characters that trigger formula execution in Excel, Google Sheets, LibreOffice.
 * CSV injection / formula injection is a real attack vector where imported data
 * containing =HYPERLINK(), =CMD(), +cmd|'..., etc. can execute when opened.
 * OWASP: https://owasp.org/www-community/attacks/CSV_Injection
 */
const FORMULA_PREFIXES = ['=', '+', '-', '@', '\t', '\r', '|', '%'];

function sanitizeCellValue(value: string): string {
  if (!value) return value;
  const trimmed = value.trim();
  if (trimmed.length === 0) return trimmed;

  // If starts with formula prefix, prepend a single-quote to neutralize
  // Exception: negative numbers (e.g. "-5.00") and currency (e.g. "$-5.00") are safe
  const first = trimmed[0]!;
  if (FORMULA_PREFIXES.includes(first)) {
    // Allow negative numbers: -123, -1.5, -$5
    if (first === '-' && /^-[\d$.,]+$/.test(trimmed)) return trimmed;
    // Allow positive numbers with +: +1, +44 (country codes)
    if (first === '+' && /^\+[\d\s()-]+$/.test(trimmed)) return trimmed;
    // Allow @ in emails
    if (first === '@') return trimmed;
    // Neutralize everything else
    return "'" + trimmed;
  }
  return trimmed;
}

/**
 * Post-processing for parsed file data:
 * 1. Sanitize cell values (CSV formula injection protection)
 * 2. Drop rows where every cell is empty
 * 3. Drop columns where every row is empty (no data at all)
 */
export function cleanParsedData(data: ParsedFileData): ParsedFileData {
  if (data.rows.length === 0) return data;

  // Step 1: Sanitize all cell values + drop fully-empty rows
  const nonEmptyRows: Record<string, string>[] = [];
  for (const row of data.rows) {
    let hasValue = false;
    const sanitized: Record<string, string> = {};
    for (const [key, val] of Object.entries(row)) {
      const clean = sanitizeCellValue(val ?? '');
      sanitized[key] = clean;
      if (clean !== '') hasValue = true;
    }
    if (hasValue) nonEmptyRows.push(sanitized);
  }

  if (nonEmptyRows.length === 0) {
    return { headers: [], rows: [] };
  }

  // Step 2: Find columns that have at least one non-empty value
  const populatedHeaders = new Set<string>();
  for (const row of nonEmptyRows) {
    for (const [key, val] of Object.entries(row)) {
      if (val !== '') {
        populatedHeaders.add(key);
      }
    }
  }

  // Step 3: Filter headers to only populated ones (preserving original order)
  const cleanHeaders = data.headers.filter((h) => populatedHeaders.has(h));

  // Step 4: Rebuild rows with only populated columns
  const cleanRows = nonEmptyRows.map((row) => {
    const cleaned: Record<string, string> = {};
    for (const header of cleanHeaders) {
      cleaned[header] = row[header] ?? '';
    }
    return cleaned;
  });

  return { headers: cleanHeaders, rows: cleanRows };
}
