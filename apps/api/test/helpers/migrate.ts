import { readdir, readFile } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const MIGRATIONS_DIR = join(__dirname, '../../src/infrastructure/database/migrations');

/**
 * Migrations that depend on pgvector / Supabase-only extensions / AI tables
 * created by 005_ai_native_features.sql (which requires pgvector).
 * These are safe to skip in the plain Alpine test Postgres.
 */
const SKIPPABLE_MIGRATIONS = new Set([
  '005_ai_native_features.sql',
  '064_ai_message_feedback.sql',
  '065_ai_experiments.sql',
  '066_ai_tool_telemetry_and_attribution.sql',
  '067_ai_proactive_platform.sql',
  '068_agent_runs.sql',
  '071_semantic_memory.sql',
  '095_ai_message_cost_tracking.sql',
  '096_ai_conversation_retention.sql',
]);

/**
 * Sanitize SQL for the test Docker PostgreSQL (plain Alpine, no Supabase).
 * Removes: extensions (except uuid-ossp, pg_trgm), vector types, GRANT/REVOKE, RLS, policies.
 */
function sanitizeForTestDb(sql: string): string {
  return (
    sql
      // Remove CREATE EXTENSION lines EXCEPT uuid-ossp and pg_trgm (available in Alpine)
      .replace(
        /^CREATE EXTENSION(?!.*(uuid-ossp|pg_trgm)).*$/gm,
        '-- [test] skipped: CREATE EXTENSION'
      )
      // Replace vector(N) column type with JSONB
      .replace(/\bvector\(\d+\)/gi, 'JSONB')
      // Remove GRANT/REVOKE statements (Supabase roles: authenticated, service_role, anon)
      .replace(/^GRANT\s+.*$/gm, '-- [test] skipped: GRANT')
      .replace(/^REVOKE\s+.*$/gm, '-- [test] skipped: REVOKE')
      // Remove RLS statements
      .replace(/^ALTER TABLE.*ENABLE ROW LEVEL SECURITY.*$/gm, '-- [test] skipped: RLS')
      .replace(/^ALTER TABLE.*FORCE ROW LEVEL SECURITY.*$/gm, '-- [test] skipped: RLS')
      // Remove multiline CREATE POLICY (up to the semicolon)
      .replace(/^CREATE POLICY[\s\S]*?;/gm, '-- [test] skipped: CREATE POLICY')
      .replace(/^DROP POLICY.*$/gm, '-- [test] skipped: DROP POLICY')
  );
}

export async function runTestMigrations(connectionString: string): Promise<void> {
  const pool = new pg.Pool({ connectionString, max: 2 });

  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS migrations (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) UNIQUE NOT NULL,
        executed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )
    `);

    const files = await readdir(MIGRATIONS_DIR);
    const sqlFiles = files.filter((f) => f.endsWith('.sql') && !f.endsWith('.skip')).sort();

    const result = await pool.query('SELECT name FROM migrations');
    const executed = new Set(result.rows.map((r) => r.name));

    for (const file of sqlFiles) {
      if (executed.has(file)) continue;

      // Skip known AI/vector-dependent migrations entirely
      if (SKIPPABLE_MIGRATIONS.has(file)) {
        console.warn(`⚠️  Skipping migration ${file}: depends on pgvector/AI tables`);
        await pool.query('INSERT INTO migrations (name) VALUES ($1) ON CONFLICT DO NOTHING', [
          file,
        ]);
        continue;
      }

      let sql = await readFile(join(MIGRATIONS_DIR, file), 'utf-8');
      sql = sanitizeForTestDb(sql);

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('INSERT INTO migrations (name) VALUES ($1)', [file]);
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');

        const msg = (error as Error).message;
        const isNonCritical =
          msg.includes('extension') ||
          msg.includes('vector') ||
          msg.includes('ivfflat') ||
          msg.includes('materialized view') ||
          file.includes('materialized_views');

        if (isNonCritical) {
          console.warn(`⚠️  Skipping migration ${file}: ${msg}`);
          try {
            await pool.query('INSERT INTO migrations (name) VALUES ($1) ON CONFLICT DO NOTHING', [
              file,
            ]);
          } catch {
            /* ignore */
          }
          continue;
        }

        throw new Error(`Migration ${file} failed: ${msg}`);
      } finally {
        client.release();
      }
    }
  } finally {
    await pool.end();
  }
}
