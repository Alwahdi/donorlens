import { runTestMigrations } from './migrate.js';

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
  console.log('Test migrations complete.');
}

export async function teardown() {
  // Docker volumes handle cleanup — nothing to do here
}
