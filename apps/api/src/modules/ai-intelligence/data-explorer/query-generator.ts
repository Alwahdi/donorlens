import { anthropic } from '../../../infrastructure/ai/providers/anthropic.js';
import { groq } from '../../../infrastructure/ai/providers/groq.js';
import { getSchemaDescription } from './schema-descriptor.js';

export type VisualizationHint = 'table' | 'bar' | 'line' | 'pie' | 'number';

export interface GeneratedQuery {
  sql: string;
  visualizationHint: VisualizationHint;
}

const SYSTEM_PROMPT = `You are a SQL query generator for a nonprofit CRM database (PostgreSQL).

${getSchemaDescription()}

RULES:
1. Generate ONLY SELECT queries. Never INSERT, UPDATE, DELETE, DROP, ALTER, TRUNCATE, CREATE, GRANT, REVOKE, COPY, or EXECUTE.
2. Always include WHERE organization_id = $1 for every table in the query (including JOINed tables).
3. Use $1 as the sole parameter placeholder for organization_id.
4. Add LIMIT 1000 unless the user specifies a different limit.
5. When displaying dollar amounts, use amount / 100.0 and alias the column clearly (e.g., amount_dollars).
6. Return ONLY the raw SQL query — no markdown fences, no explanation, no comments.
7. Never use semicolons at the end.
8. For date grouping, use date_trunc().
9. Use meaningful column aliases for aggregations.`;

export function inferVisualizationHint(sql: string, question: string): VisualizationHint {
  const upper = sql.toUpperCase();
  const q = question.toLowerCase();

  if (/\bCOUNT\s*\(/i.test(sql) && !/\bGROUP\s+BY\b/i.test(sql)) {
    return 'number';
  }

  if (/\bSUM\s*\(/i.test(sql) && !/\bGROUP\s+BY\b/i.test(sql)) {
    return 'number';
  }

  if (/\bGROUP\s+BY\b/i.test(sql)) {
    if (
      /date_trunc/i.test(sql) ||
      q.includes('over time') ||
      q.includes('by month') ||
      q.includes('by week') ||
      q.includes('trend') ||
      q.includes('by year') ||
      q.includes('by day')
    ) {
      return 'line';
    }

    if (/\bCOUNT\s*\(/i.test(sql)) {
      const groupByMatch = upper.match(/GROUP\s+BY\s+(.+?)(?:\s+ORDER|\s+LIMIT|\s+HAVING|$)/);
      if (groupByMatch) {
        const groupCols = groupByMatch[1].split(',').length;
        if (groupCols === 1) return 'pie';
      }
      return 'bar';
    }

    return 'bar';
  }

  return 'table';
}

export async function generateSQL(
  naturalLanguage: string,
  _orgId: string
): Promise<GeneratedQuery> {
  const provider = groq.isAvailable ? groq : anthropic;
  const response = await provider.complete({
    messages: [{ role: 'user', content: naturalLanguage }],
    system: SYSTEM_PROMPT,
    maxTokens: 1024,
    temperature: 0,
  });

  let sql = response.trim();

  // Strip markdown code fences if the model included them
  if (sql.startsWith('```')) {
    sql = sql
      .replace(/^```(?:sql)?\n?/, '')
      .replace(/\n?```$/, '')
      .trim();
  }

  const visualizationHint = inferVisualizationHint(sql, naturalLanguage);

  return { sql, visualizationHint };
}
