import { env } from '../../infrastructure/env.js';
import { logger } from '../../infrastructure/observability/index.js';
import { fieldMaps } from './field-maps.js';
import { detectDateFormat } from './transforms.js';
import type { ImportEntityType, DataQualitySuggestion } from './types.js';

const AI_ANALYSIS_TIMEOUT_MS = 5_000;

export async function analyzeDataQuality(
  rows: Record<string, string>[],
  mapping: Record<string, string>,
  entityType: ImportEntityType
): Promise<DataQualitySuggestion[]> {
  const suggestions: DataQualitySuggestion[] = [];
  const fields = fieldMaps[entityType];
  const fieldMap = new Map(fields.map((f) => [f.key, f]));

  // Invert mapping: targetField → sourceColumn
  const reverseMapping: Record<string, string> = {};
  for (const [src, target] of Object.entries(mapping)) {
    reverseMapping[target] = src;
  }

  // Collect column values
  const columnValues: Record<string, string[]> = {};
  for (const [targetField, srcCol] of Object.entries(reverseMapping)) {
    columnValues[targetField] = rows.map((r) => r[srcCol]?.trim() ?? '').filter(Boolean);
  }

  // ─── Deterministic Checks ──────────────────────────────────────────

  // 1. Mixed date formats
  for (const [targetField, values] of Object.entries(columnValues)) {
    const fieldDef = fieldMap.get(targetField);
    if (fieldDef?.type !== 'date') continue;

    const formats = new Set<string>();
    for (const v of values.slice(0, 50)) {
      const fmt = detectDateFormat([v]);
      if (fmt) formats.add(fmt);
    }
    if (formats.size > 1) {
      suggestions.push({
        type: 'mixed_dates',
        severity: 'warning',
        field: targetField,
        message: `Mixed date formats detected: ${[...formats].join(', ')}. Dates will be auto-converted.`,
      });
    }
  }

  // 2. Potential duplicates (fuzzy name+email)
  const emailCol = reverseMapping['email'] || reverseMapping['contactEmail'];
  const firstNameCol = reverseMapping['firstName'];
  if (emailCol) {
    const seen = new Map<string, number[]>();
    for (let i = 0; i < rows.length; i++) {
      const email = (rows[i]![emailCol] ?? '').toLowerCase().trim();
      const name = firstNameCol ? (rows[i]![firstNameCol] ?? '').toLowerCase().trim() : '';
      const key = `${email}|${name}`;
      if (!email) continue;
      if (!seen.has(key)) seen.set(key, []);
      seen.get(key)!.push(i + 1);
    }
    const dupes = [...seen.values()].filter((arr) => arr.length > 1);
    if (dupes.length > 0) {
      const affectedRows = dupes.flatMap((d) => d).slice(0, 50);
      suggestions.push({
        type: 'duplicates',
        severity: 'warning',
        message: `${dupes.length} potential duplicate group(s) found based on email${firstNameCol ? ' + name' : ''}.`,
        affectedRows,
        suggestion: 'Consider using "Update existing" duplicate strategy.',
      });
    }
  }

  // 3. Outlier amounts (>3 std devs)
  for (const [targetField, values] of Object.entries(columnValues)) {
    const fieldDef = fieldMap.get(targetField);
    if (fieldDef?.type !== 'number' || values.length < 5) continue;

    const nums = values.map(Number).filter((n) => !isNaN(n));
    if (nums.length < 5) continue;

    const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
    const stdDev = Math.sqrt(nums.reduce((a, b) => a + (b - mean) ** 2, 0) / nums.length);

    if (stdDev === 0) continue;
    const outlierRows: number[] = [];
    const srcCol = reverseMapping[targetField]!;
    for (let i = 0; i < rows.length && outlierRows.length < 20; i++) {
      const val = Number(rows[i]![srcCol]);
      if (!isNaN(val) && Math.abs(val - mean) > 3 * stdDev) {
        outlierRows.push(i + 1);
      }
    }

    if (outlierRows.length > 0) {
      suggestions.push({
        type: 'outliers',
        severity: 'info',
        field: targetField,
        message: `${outlierRows.length} outlier value(s) detected (>3 standard deviations from mean of ${mean.toFixed(2)}).`,
        affectedRows: outlierRows,
        suggestion: 'Review these values for potential data entry errors.',
      });
    }
  }

  // 4. Inconsistent casing
  for (const [targetField, values] of Object.entries(columnValues)) {
    const fieldDef = fieldMap.get(targetField);
    if (fieldDef?.type !== 'string' || values.length < 5) continue;
    if (['notes', 'tags', 'description'].includes(targetField)) continue;

    let allUpper = 0;
    let allLower = 0;
    let mixed = 0;
    for (const v of values.slice(0, 50)) {
      if (v === v.toUpperCase()) allUpper++;
      else if (v === v.toLowerCase()) allLower++;
      else mixed++;
    }
    const total = allUpper + allLower + mixed;
    if (total >= 5 && allUpper > 0 && allUpper / total > 0.1 && allUpper / total < 0.9) {
      suggestions.push({
        type: 'inconsistent_casing',
        severity: 'info',
        field: targetField,
        message: `Inconsistent casing in ${fieldDef.label}: ${allUpper} ALL CAPS, ${allLower} lowercase, ${mixed} mixed case.`,
      });
    }
  }

  // 5. High % of empty values
  for (const [targetField, srcCol] of Object.entries(reverseMapping)) {
    const fieldDef = fieldMap.get(targetField);
    if (!fieldDef || fieldDef.virtual) continue;

    const total = rows.length;
    const empty = rows.filter((r) => !r[srcCol]?.trim()).length;
    const emptyPct = total > 0 ? empty / total : 0;

    if (emptyPct > 0.5 && total > 5) {
      suggestions.push({
        type: 'empty_values',
        severity: emptyPct > 0.9 ? 'warning' : 'info',
        field: targetField,
        message: `${Math.round(emptyPct * 100)}% of rows have empty ${fieldDef.label} values.`,
        suggestion: emptyPct > 0.9 ? 'Consider removing this field mapping.' : undefined,
      });
    }
  }

  // ─── Optional AI Analysis ──────────────────────────────────────────
  if (env.ANTHROPIC_API_KEY && !env.ANTHROPIC_API_KEY.includes('your-')) {
    try {
      const aiSuggestions = await analyzeWithAI(rows, mapping, entityType);
      suggestions.push(...aiSuggestions);
    } catch (err) {
      logger.warn({ err }, 'AI data quality analysis skipped');
    }
  }

  return suggestions;
}

async function analyzeWithAI(
  rows: Record<string, string>[],
  mapping: Record<string, string>,
  entityType: ImportEntityType
): Promise<DataQualitySuggestion[]> {
  const sampleRows = rows.slice(0, 20).map((row) => {
    const mapped: Record<string, string> = {};
    for (const [src, target] of Object.entries(mapping)) {
      if (row[src]?.trim()) mapped[target] = row[src]!.trim();
    }
    return mapped;
  });

  const prompt = `Analyze this ${entityType} import data for quality issues. Return ONLY a JSON array of suggestions.

Sample data (${Math.min(rows.length, 20)} of ${rows.length} rows):
${JSON.stringify(sampleRows, null, 2)}

Look for:
- Data patterns suggesting wrong field mapping
- Inconsistent formatting within columns
- Values that seem like they belong in different fields
- Suspicious or placeholder values

Return format:
[{"type":"ai_pattern","severity":"info"|"warning","field":"fieldName","message":"description","suggestion":"how to fix"}]

Return [] if no issues found.`;

  const { anthropic } = await import('../../infrastructure/ai/providers/anthropic.js');

  const resultPromise = anthropic.complete({
    messages: [{ role: 'user', content: prompt }],
    temperature: 0,
    maxTokens: 1024,
  });

  const timeoutPromise = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error('AI analysis timeout')), AI_ANALYSIS_TIMEOUT_MS)
  );

  const response = await Promise.race([resultPromise, timeoutPromise]);

  let jsonStr = response.trim();
  const codeBlockMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (codeBlockMatch) jsonStr = codeBlockMatch[1]!.trim();

  const parsed = JSON.parse(jsonStr) as DataQualitySuggestion[];
  return Array.isArray(parsed) ? parsed.map((s) => ({ ...s, type: 'ai_pattern' as const })) : [];
}
