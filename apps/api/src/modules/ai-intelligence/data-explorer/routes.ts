import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../../infrastructure/tenant/context.js';
import { sendSuccess, sendCreated } from '../../../infrastructure/http/response.js';
import { pool } from '../../../infrastructure/database/client.js';
import { db } from '../../../infrastructure/database/kysely.js';
import { logger } from '../../../infrastructure/observability/logger.js';
import { generateSQL, inferVisualizationHint } from './query-generator.js';
import { validateAndSanitize } from './sql-validator.js';

const querySchema = z.object({
  question: z.string().min(3).max(1000),
});

const executeSqlSchema = z.object({
  sql: z.string().min(5).max(5000),
  visualizationHint: z.enum(['table', 'bar', 'line', 'pie', 'number']).optional(),
});

const saveSchema = z.object({
  name: z.string().min(1).max(200),
  naturalLanguage: z.string().min(1),
  generatedSql: z.string().min(1),
  resultSchema: z.record(z.unknown()).optional(),
  visualizationHint: z.enum(['table', 'bar', 'line', 'pie', 'number']).optional(),
});

export async function dataExplorerRoutes(app: FastifyInstance) {
  const pre = [requireAuth, requireTenantContext()];

  app.post('/api/ai/data-explorer/query', { preHandler: pre }, async (request, reply) => {
    const { question } = querySchema.parse(request.body);
    const { organizationId } = request.tenant!;

    let generated;
    try {
      generated = await generateSQL(question, organizationId);
    } catch (err: any) {
      logger.error({ err, question }, 'Data explorer SQL generation failed');
      return reply.status(502).send({
        success: false,
        error: {
          message: 'AI service is temporarily unavailable. Please try again.',
          code: 'AI_UNAVAILABLE',
        },
      });
    }

    let sanitizedSql: string;
    try {
      sanitizedSql = validateAndSanitize(generated.sql, organizationId);
    } catch (err: any) {
      logger.warn({ err, question, sql: generated.sql }, 'Generated SQL failed validation');
      return reply.status(400).send({
        success: false,
        error: {
          message: 'The AI generated an invalid query. Please rephrase your question.',
          code: 'INVALID_GENERATED_SQL',
        },
      });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SET TRANSACTION READ ONLY');
      await client.query("SET LOCAL statement_timeout = '10000'");
      const result = await client.query(sanitizedSql, [organizationId]);
      await client.query('COMMIT');

      const columns = result.fields.map((f) => f.name);

      return sendSuccess(reply, {
        sql: sanitizedSql,
        rows: result.rows,
        columns,
        rowCount: result.rowCount ?? 0,
        visualizationHint: generated.visualizationHint,
      });
    } catch (err: any) {
      await client.query('ROLLBACK').catch(() => {});

      if (err.message?.includes('statement timeout')) {
        logger.warn({ question, sql: sanitizedSql }, 'Data explorer query timed out');
        return reply.status(408).send({
          success: false,
          error: { message: 'Query timed out. Try a simpler question.', code: 'QUERY_TIMEOUT' },
        });
      }

      logger.error({ err, question, sql: sanitizedSql }, 'Data explorer query failed');
      return reply.status(400).send({
        success: false,
        error: { message: `Query execution failed: ${err.message}`, code: 'QUERY_ERROR' },
      });
    } finally {
      client.release();
    }
  });

  app.post('/api/ai/data-explorer/execute-sql', { preHandler: pre }, async (request, reply) => {
    const { sql, visualizationHint } = executeSqlSchema.parse(request.body);
    const { organizationId } = request.tenant!;

    let sanitizedSql: string;
    try {
      sanitizedSql = validateAndSanitize(sql, organizationId);
    } catch (err: any) {
      return reply.status(400).send({
        success: false,
        error: {
          message: err.message || 'Invalid SQL query',
          code: 'INVALID_SQL',
        },
      });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SET TRANSACTION READ ONLY');
      await client.query("SET LOCAL statement_timeout = '10000'");
      const result = await client.query(sanitizedSql, [organizationId]);
      await client.query('COMMIT');

      const columns = result.fields.map((f) => f.name);
      const hint = visualizationHint ?? inferVisualizationHint(sql, '');

      return sendSuccess(reply, {
        sql: sanitizedSql,
        rows: result.rows,
        columns,
        rowCount: result.rowCount ?? 0,
        visualizationHint: hint,
      });
    } catch (err: any) {
      await client.query('ROLLBACK').catch(() => {});

      if (err.message?.includes('statement timeout')) {
        logger.warn({ sql: sanitizedSql }, 'Data explorer raw SQL query timed out');
        return reply.status(408).send({
          success: false,
          error: { message: 'Query timed out. Try a simpler query.', code: 'QUERY_TIMEOUT' },
        });
      }

      logger.error({ err, sql: sanitizedSql }, 'Data explorer raw SQL query failed');
      return reply.status(400).send({
        success: false,
        error: { message: `Query execution failed: ${err.message}`, code: 'QUERY_ERROR' },
      });
    } finally {
      client.release();
    }
  });

  app.post('/api/ai/data-explorer/save', { preHandler: pre }, async (request, reply) => {
    const body = saveSchema.parse(request.body);
    const { organizationId } = request.tenant!;
    const userId = request.user!.id;

    const result = await db
      .insertInto('saved_queries' as any)
      .values({
        organization_id: organizationId,
        user_id: userId,
        name: body.name,
        natural_language: body.naturalLanguage,
        generated_sql: body.generatedSql,
        result_schema: body.resultSchema ? JSON.stringify(body.resultSchema) : null,
        visualization_hint: body.visualizationHint ?? null,
      })
      .returning([
        'id',
        'name',
        'natural_language',
        'generated_sql',
        'visualization_hint',
        'created_at',
      ])
      .executeTakeFirstOrThrow();

    return sendCreated(reply, result);
  });

  app.get('/api/ai/data-explorer/saved', { preHandler: pre }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const userId = request.user!.id;

    const rows = await db
      .selectFrom('saved_queries' as any)
      .selectAll()
      .where('organization_id', '=', organizationId)
      .where('user_id', '=', userId)
      .orderBy('created_at', 'desc')
      .limit(100)
      .execute();

    return sendSuccess(reply, rows);
  });

  app.delete('/api/ai/data-explorer/saved/:id', { preHandler: pre }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const { organizationId } = request.tenant!;
    const userId = request.user!.id;

    await db
      .deleteFrom('saved_queries' as any)
      .where('id', '=', id)
      .where('organization_id', '=', organizationId)
      .where('user_id', '=', userId)
      .execute();

    return reply.status(204).send();
  });
}
