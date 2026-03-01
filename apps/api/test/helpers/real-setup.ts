/**
 * Setup for real integration tests.
 *
 * Env vars are set via vitest.config.ts `env` option, so we do NOT call
 * dotenv.config() here — that would load .env and overwrite the test DB URL.
 */

process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
