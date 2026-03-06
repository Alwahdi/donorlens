/**
 * Global Test Setup
 *
 * Runs before all tests to configure the test environment.
 *
 * IMPORTANT: We forcibly set env vars here because dotenv v17 auto-injects
 * from .env on import, which would override our test values with production
 * credentials (Redis, DB, etc.).
 */

import { config } from 'dotenv';
import { beforeAll } from 'vitest';

// Load test environment variables with override to beat dotenv v17 auto-injection
config({ path: '.env.test', override: true });

// Force-set critical vars so dotenv v17 auto-inject from .env can't overwrite them
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
process.env.DATABASE_URL = 'postgresql://donorlens:donorlens_test@localhost:5433/donorlens_test';
process.env.REDIS_URL = 'redis://localhost:6380';
process.env.JWT_SECRET = 'test-jwt-secret-at-least-32-chars-long-for-testing';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-32-chars-long-for-testing';
process.env.STRIPE_SECRET_KEY = 'sk_test_fake_key_for_testing_only';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_fake_secret_for_testing';

beforeAll(() => {
  // Global setup if needed
});
