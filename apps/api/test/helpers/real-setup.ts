/**
 * Setup for real integration tests.
 *
 * Env vars are set via vitest.config.ts `env` option, so we do NOT call
 * dotenv.config() here — that would load .env and overwrite the test DB URL.
 */

process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
process.env.DATABASE_URL = 'postgresql://donorlens:donorlens_test@localhost:5433/donorlens_test';
process.env.DATABASE_SSL = 'false';
process.env.REDIS_URL = 'redis://localhost:6380';
process.env.JWT_SECRET = 'test-jwt-secret-at-least-32-chars-long';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-32-chars-long';
process.env.STRIPE_SECRET_KEY = 'sk_test_fake_key_for_testing_only';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_fake_secret_for_testing';
