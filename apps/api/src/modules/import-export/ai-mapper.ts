import { env } from '../../infrastructure/env.js';
import { logger } from '../../infrastructure/observability/index.js';
import { fieldMaps } from './field-maps.js';
import type { EntityType, MappingConfidence, EntityTypeDetection } from './types.js';

export interface AIMappingResult {
  mapping: Record<string, string>;
  confidence: Record<string, MappingConfidence>;
  unmappedHeaders: string[];
}

const AI_TIMEOUT_MS = 10_000;

export async function aiDetectEntityType(
  headers: string[],
  sampleRows: Record<string, string>[]
): Promise<EntityTypeDetection | null> {
  if (!env.ANTHROPIC_API_KEY || env.ANTHROPIC_API_KEY.includes('your-')) return null;

  const entityTypes: EntityType[] = ['contacts', 'donations', 'campaigns', 'events'];
  const fieldSummary = entityTypes.map((et) => {
    const fields = fieldMaps[et].filter((f) => !f.virtual).map((f) => f.key).join(', ');
    return `- ${et}: ${fields}`;
  }).join('\n');

  const sampleText = sampleRows.slice(0, 3).map((row, i) => `Row ${i + 1}: ${JSON.stringify(row)}`).join('\n');

  const prompt = `You are a data classification assistant. Given CSV headers and sample data, determine what type of data this file contains.

Possible types:
${fieldSummary}

File headers: ${JSON.stringify(headers)}

Sample data:
${sampleText}

Respond with ONLY valid JSON:
{"entityType": "contacts"|"donations"|"campaigns"|"events", "confidence": 0.0-1.0}`;

  try {
    const { anthropic } = await import('../../infrastructure/ai/providers/anthropic.js');
    const resultPromise = anthropic.complete({ messages: [{ role: 'user', content: prompt }], temperature: 0, maxTokens: 128 });
    const timeoutPromise = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('AI timeout')), AI_TIMEOUT_MS));
    const response = await Promise.race([resultPromise, timeoutPromise]);

    let jsonStr = response.trim();
    const codeBlockMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (codeBlockMatch) jsonStr = codeBlockMatch[1]!.trim();

    const parsed = JSON.parse(jsonStr) as { entityType: string; confidence: number };
    if (!entityTypes.includes(parsed.entityType as EntityType)) return null;

    return {
      entityType: parsed.entityType as EntityType,
      confidence: Math.min(1, Math.max(0, parsed.confidence)),
      scores: { contacts: 0, donations: 0, campaigns: 0, events: 0, [parsed.entityType]: parsed.confidence * 10 },
    };
  } catch (err) {
    logger.warn({ err }, 'AI entity type detection failed');
    return null;
  }
}

export async function aiDetectMapping(
  headers: string[],
  sampleRows: Record<string, string>[],
  entityType: EntityType
): Promise<AIMappingResult | null> {
  if (!env.ANTHROPIC_API_KEY || env.ANTHROPIC_API_KEY.includes('your-')) {
    return null;
  }

  const fields = fieldMaps[entityType];
  const fieldDescriptions = fields
    .filter((f) => !f.virtual)
    .map((f) => `- ${f.key}: ${f.label} (${f.type}${f.required ? ', required' : ''})`)
    .join('\n');

  const sampleText = sampleRows
    .slice(0, 5)
    .map((row, i) => `Row ${i + 1}: ${JSON.stringify(row)}`)
    .join('\n');

  const prompt = `You are a data mapping assistant. Given CSV/spreadsheet headers and sample data, map each header to the most appropriate target field.

Target fields for "${entityType}":
${fieldDescriptions}

File headers: ${JSON.stringify(headers)}

Sample data:
${sampleText}

For each header, determine the best target field match. Respond with ONLY valid JSON in this exact format:
{
  "mappings": [
    {"header": "Header Name", "field": "targetFieldKey", "confidence": "high"},
    {"header": "Other Header", "field": null, "confidence": "low"}
  ]
}

Rules:
- "field" must be one of the target field keys listed above, or null if no match
- "confidence": "high" = exact or obvious match, "medium" = likely match based on data patterns, "low" = uncertain
- Do NOT map multiple headers to the same field
- Analyze sample data values to help determine field types (dates, emails, amounts, etc.)`;

  try {
    const { anthropic } = await import('../../infrastructure/ai/providers/anthropic.js');

    const resultPromise = anthropic.complete({
      messages: [{ role: 'user', content: prompt }],
      temperature: 0,
      maxTokens: 1024,
    });

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('AI mapping timeout')), AI_TIMEOUT_MS)
    );

    const response = await Promise.race([resultPromise, timeoutPromise]);

    // Parse JSON from response (handle markdown code blocks)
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

    // Only return if we mapped at least one field
    if (Object.keys(mapping).length === 0) return null;

    return { mapping, confidence, unmappedHeaders };
  } catch (err) {
    logger.warn({ err }, 'AI field mapping failed, falling back to alias detection');
    return null;
  }
}
