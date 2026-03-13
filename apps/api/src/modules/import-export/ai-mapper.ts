import { env } from '../../infrastructure/env.js';
import { logger } from '../../infrastructure/observability/index.js';
import { fieldMaps } from './field-maps.js';
import { filterCoreHeaders } from './column-classifier.js';
import type { ImportEntityType, MappingConfidence, EntityTypeDetection } from './types.js';

export interface AIMappingResult {
  mapping: Record<string, string>;
  confidence: Record<string, MappingConfidence>;
  unmappedHeaders: string[];
}

const AI_TIMEOUT_MS = 15_000;

export async function aiDetectEntityType(
  headers: string[],
  sampleRows: Record<string, string>[]
): Promise<EntityTypeDetection | null> {
  if (!env.ANTHROPIC_API_KEY || env.ANTHROPIC_API_KEY.includes('your-')) return null;

  // Pre-filter: only send core headers to AI (saves tokens, reduces confusion)
  const { coreHeaders } = filterCoreHeaders(headers);

  const entityTypes: ImportEntityType[] = ['contacts', 'donations', 'campaigns', 'events'];
  const fieldSummary = entityTypes
    .map((et) => {
      const fields = fieldMaps[et]
        .filter((f) => !f.virtual)
        .map((f) => f.key)
        .join(', ');
      return `- ${et}: ${fields}`;
    })
    .join('\n');

  // Only include core header values in sample
  const sampleText = sampleRows
    .slice(0, 3)
    .map((row, i) => {
      const filtered: Record<string, string> = {};
      for (const h of coreHeaders) {
        if (row[h]?.trim()) filtered[h] = row[h]!.trim();
      }
      return `Row ${i + 1}: ${JSON.stringify(filtered)}`;
    })
    .join('\n');

  const prompt = `You are a data classification assistant for a nonprofit CRM. Given CSV headers and sample data, determine what type of data this file contains.

IMPORTANT: Many CRM exports (like Flipcause, Bloomerang, etc.) export contacts with aggregated donation stats and yearly rollups mixed in. If you see personal fields (name, email, address, phone) alongside aggregate columns (Total Donations, Years Contributed, 2022 Amounts), this is a CONTACTS export, not a donations export.

Possible types:
${fieldSummary}

File headers (filtered to core data): ${JSON.stringify(coreHeaders)}

Sample data:
${sampleText}

Respond with ONLY valid JSON:
{"entityType": "contacts"|"donations"|"campaigns"|"events", "confidence": 0.0-1.0}`;

  try {
    const { anthropic } = await import('../../infrastructure/ai/providers/anthropic.js');
    const resultPromise = anthropic.complete({
      messages: [{ role: 'user', content: prompt }],
      temperature: 0,
      maxTokens: 128,
    });
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('AI timeout')), AI_TIMEOUT_MS)
    );
    const response = await Promise.race([resultPromise, timeoutPromise]);

    let jsonStr = response.trim();
    const codeBlockMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (codeBlockMatch) jsonStr = codeBlockMatch[1]!.trim();

    const parsed = JSON.parse(jsonStr) as { entityType: string; confidence: number };
    if (!entityTypes.includes(parsed.entityType as ImportEntityType)) return null;

    return {
      entityType: parsed.entityType as ImportEntityType,
      confidence: Math.min(1, Math.max(0, parsed.confidence)),
      scores: {
        contacts: 0,
        donations: 0,
        campaigns: 0,
        events: 0,
        [parsed.entityType]: parsed.confidence * 10,
      },
    };
  } catch (err) {
    logger.warn({ err }, 'AI entity type detection failed');
    return null;
  }
}

export async function aiDetectMapping(
  headers: string[],
  sampleRows: Record<string, string>[],
  entityType: ImportEntityType
): Promise<AIMappingResult | null> {
  if (!env.ANTHROPIC_API_KEY || env.ANTHROPIC_API_KEY.includes('your-')) {
    return null;
  }

  // Pre-filter headers: classify and only send core/employment columns to AI
  const { coreHeaders, skippedColumns } = filterCoreHeaders(headers);

  // If all headers are non-core (unlikely but possible), skip AI
  if (coreHeaders.length === 0) return null;

  const fields = fieldMaps[entityType];
  const fieldDescriptions = fields
    .filter((f) => !f.virtual)
    .map((f) => `- ${f.key}: ${f.label} (${f.type}${f.required ? ', required' : ''})`)
    .join('\n');

  const virtualFields = fields
    .filter((f) => f.virtual)
    .map(
      (f) =>
        `- ${f.key}: ${f.label} (virtual — auto-processed, e.g. fullName splits to firstName+lastName)`
    )
    .join('\n');

  // Only include core header values in sample to save tokens
  const sampleText = sampleRows
    .slice(0, 5)
    .map((row, i) => {
      const filtered: Record<string, string> = {};
      for (const h of coreHeaders) {
        if (row[h]?.trim()) filtered[h] = row[h]!.trim();
      }
      return `Row ${i + 1}: ${JSON.stringify(filtered)}`;
    })
    .join('\n');

  const prompt = `You are a data mapping assistant for a nonprofit CRM import tool. Map each CSV header to the best target field.

Target fields for "${entityType}":
${fieldDescriptions}
${virtualFields ? `\nVirtual fields (can map, will be auto-processed):\n${virtualFields}` : ''}

Headers to map: ${JSON.stringify(coreHeaders)}

Sample data:
${sampleText}

Rules:
- "field" must be one of the target field keys listed above, or null if no match
- "confidence": "high" = exact or obvious match, "medium" = likely match, "low" = uncertain
- Do NOT map multiple headers to the same field (except: prefer most specific — e.g. "Primary Mobile Number" > "Primary Home Number" for phone)
- Headers like "Employer", "Position/Title" map to employer/jobTitle fields
- If a header seems like a person's name variant (Formal Name, Nick Name), map to the closest field
- Analyze sample data values to confirm field types
- If unsure, set field to null — do NOT force bad mappings

Respond with ONLY valid JSON:
{
  "mappings": [
    {"header": "Header Name", "field": "targetFieldKey", "confidence": "high"},
    {"header": "Other Header", "field": null, "confidence": "low"}
  ]
}`;

  try {
    const { anthropic } = await import('../../infrastructure/ai/providers/anthropic.js');

    const resultPromise = anthropic.complete({
      messages: [{ role: 'user', content: prompt }],
      temperature: 0,
      maxTokens: 2048,
    });

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('AI mapping timeout')), AI_TIMEOUT_MS)
    );

    const response = await Promise.race([resultPromise, timeoutPromise]);

    let jsonStr = response.trim();
    const codeBlockMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (codeBlockMatch) jsonStr = codeBlockMatch[1]!.trim();

    const parsed = JSON.parse(jsonStr) as {
      mappings: Array<{ header: string; field: string | null; confidence: MappingConfidence }>;
    };

    const mapping: Record<string, string> = {};
    const confidence: Record<string, MappingConfidence> = {};
    const unmappedHeaders: string[] = [];
    const usedFields = new Set<string>();
    const validFieldKeys = new Set(fields.map((f) => f.key));

    for (const m of parsed.mappings) {
      if (m.field && validFieldKeys.has(m.field) && !usedFields.has(m.field)) {
        mapping[m.header] = m.field;
        confidence[m.header] = m.confidence || 'medium';
        usedFields.add(m.field);
      } else {
        unmappedHeaders.push(m.header);
      }
    }

    // Add all skipped (non-core) headers as unmapped
    for (const col of skippedColumns) {
      unmappedHeaders.push(col.header);
    }

    if (Object.keys(mapping).length === 0) return null;

    return { mapping, confidence, unmappedHeaders };
  } catch (err) {
    logger.warn({ err }, 'AI field mapping failed, falling back to alias detection');
    return null;
  }
}
