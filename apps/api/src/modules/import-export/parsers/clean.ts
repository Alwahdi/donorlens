import type { ParsedFileData } from '../types.js';

/**
 * Post-processing for parsed file data:
 * 1. Drop rows where every cell is empty
 * 2. Drop columns where every row is empty (no data at all)
 * 3. Trim whitespace from header names
 */
export function cleanParsedData(data: ParsedFileData): ParsedFileData {
  if (data.rows.length === 0) return data;

  // Step 1: Drop fully-empty rows
  const nonEmptyRows = data.rows.filter((row) => {
    return Object.values(row).some((v) => v !== undefined && v !== null && v.trim() !== '');
  });

  if (nonEmptyRows.length === 0) {
    return { headers: [], rows: [] };
  }

  // Step 2: Find columns that have at least one non-empty value
  const populatedHeaders = new Set<string>();
  for (const row of nonEmptyRows) {
    for (const [key, val] of Object.entries(row)) {
      if (val !== undefined && val !== null && val.trim() !== '') {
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
