import { readdir, readFile } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const MIGRATIONS_DIR = join(__dirname, '../../src/infrastructure/database/migrations');

/**
 * Sanitize SQL for the test Docker PostgreSQL (plain Alpine, no Supabase).
 * Removes: extensions, vector types, GRANT/REVOKE, RLS, and Supabase-specific statements.
 */
function sanitizeForTestDb(sql: string): string {
  return (
    sql
      // Remove CREATE EXTENSION lines EXCEPT uuid-ossp (needed for uuid_generate_v4)
      .replace(/^CREATE EXTENSION(?!.*uuid-ossp).*$/gm, '-- [test] skipped: CREATE EXTENSION')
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

        // Log but don't fail for non-critical migrations (AI features, materialized views)
        const msg = (error as Error).message;
        const isNonCritical =
          msg.includes('extension') ||
          msg.includes('vector') ||
          msg.includes('materialized view') ||
          file.includes('ai_native') ||
          file.includes('materialized_views');

        if (isNonCritical) {
          console.warn(`⚠️  Skipping migration ${file}: ${msg}`);
          // Mark as executed so we don't retry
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
