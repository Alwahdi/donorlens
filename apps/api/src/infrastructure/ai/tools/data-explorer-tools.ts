import type { AITool } from '../providers/anthropic.js';
import type { ToolContext, ToolModule } from './types.js';
import { logger } from '../../observability/logger.js';

const TOOLS: AITool[] = [
  {
    name: 'explore_data',
    description:
      'Answer a data question about donors, donations, campaigns, events, or other CRM data by generating and executing a SQL query. Input is a natural language question.',
    input_schema: {
      type: 'object',
      properties: {
        question: {
          type: 'string',
          description: 'A natural language question about the organization data',
        },
      },
      required: ['question'],
    },
  },
];

async function execute(
  toolName: string,
  params: Record<string, unknown>,
  context: ToolContext
): Promise<unknown> {
  if (toolName !== 'explore_data') {
    throw new Error(`Unknown data explorer tool: ${toolName}`);
  }

  const { question } = params as { question: string };

  const { generateSQL } =
    await import('../../../modules/ai-intelligence/data-explorer/query-generator.js');
  const { validateAndSanitize } =
    await import('../../../modules/ai-intelligence/data-explorer/sql-validator.js');
  const { pool } = await import('../../database/client.js');

  const generated = await generateSQL(question, context.organizationId);
  const sanitizedSql = validateAndSanitize(generated.sql, context.organizationId);

  const client = await pool.connect();
  try {
    await client.query('BEGIN READ ONLY');
    await client.query("SET LOCAL statement_timeout = '10000'");
    const result = await client.query(sanitizedSql, [context.organizationId]);
    await client.query('COMMIT');

    const columns = result.fields.map((f: any) => f.name);
    const rowCount = result.rowCount ?? 0;

    if (rowCount === 0) {
      return { message: 'No results found.', sql: sanitizedSql, columns, rows: [], rowCount: 0 };
    }

    // Truncate for chat context
    const displayRows = result.rows.slice(0, 20);
    return {
      sql: sanitizedSql,
      columns,
      rows: displayRows,
      rowCount,
      truncated: rowCount > 20,
      visualizationHint: generated.visualizationHint,
    };
  } catch (err: any) {
    await client.query('ROLLBACK').catch(() => {});
    logger.error({ err, question, sql: sanitizedSql }, 'explore_data tool query failed');
    return { error: `Query failed: ${err.message}`, sql: sanitizedSql };
  } finally {
    client.release();
  }
}

export const dataExplorerTools: ToolModule = {
  tools: TOOLS,
  execute,
  handles: (name: string) => name === 'explore_data',
};
