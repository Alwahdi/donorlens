import { runTestMigrations } from './migrate.js';
import pg from 'pg';

const TEST_DB_URL = 'postgresql://donorlens:donorlens_test@localhost:5433/donorlens_test';

export async function setup() {
  // Set env vars before any module imports
  process.env.NODE_ENV = 'test';
  process.env.LOG_LEVEL = 'silent';
  process.env.DATABASE_URL = TEST_DB_URL;
  process.env.DATABASE_SSL = 'false';
  process.env.REDIS_URL = 'redis://localhost:6380';
  process.env.JWT_SECRET = 'test-jwt-secret-at-least-32-chars-long';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-32-chars-long';
  process.env.JWT_ISSUER = 'dl-v2-test';
  process.env.STRIPE_SECRET_KEY = 'sk_test_fake_key_for_testing_only';
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_fake_secret_for_testing';

  console.log('Running test migrations...');
  await runTestMigrations(TEST_DB_URL);

  // Fix schema gaps: migration 002 creates api_keys without columns that
  // migration 083 (CREATE IF NOT EXISTS) assumes it can add. Add them here.
  const pool = new pg.Pool({ connectionString: TEST_DB_URL, max: 2 });
  try {
    await pool.query(
      "ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS key_prefix VARCHAR(10) NOT NULL DEFAULT ''"
    );
    await pool.query('ALTER TABLE api_keys ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ');
  } catch {
    // Columns may already exist
  } finally {
    await pool.end();
  }

  console.log('Test migrations complete.');
}

export async function teardown() {
  // Docker volumes handle cleanup — nothing to do here
}
