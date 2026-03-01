/**
 * Global Test Setup
 *
 * Runs before all tests to configure the test environment.
 */

import { config } from 'dotenv';
import { beforeAll } from 'vitest';

// Load test environment variables
config({ path: '.env.test' });

// Set defaults for missing env vars
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-at-least-32-chars-long';
process.env.JWT_REFRESH_SECRET =
  process.env.JWT_REFRESH_SECRET || 'test-refresh-secret-at-least-32-chars-long';

// Stripe keys required by env.ts validation
process.env.STRIPE_SECRET_KEY =
  process.env.STRIPE_SECRET_KEY || 'sk_test_fake_key_for_testing_only';
process.env.STRIPE_WEBHOOK_SECRET =
  process.env.STRIPE_WEBHOOK_SECRET || 'whsec_test_fake_secret_for_testing';

beforeAll(() => {
  // Global setup if needed
});
