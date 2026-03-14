/**
 * Environment Validation Security Tests
 *
 * Verifies that the Zod env schema correctly rejects dangerous or
 * incomplete configurations that could compromise the application.
 *
 * Run with: pnpm test test/security/env-validation.test.ts
 */

import { describe, it, expect } from 'vitest';
import { envSchema } from '../../src/infrastructure/env.js';

const VALID_ENV = {
  NODE_ENV: 'test',
  PORT: '3001',
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/testdb',
  JWT_SECRET: 'a-test-jwt-secret-that-is-at-least-32-characters-long',
  STRIPE_SECRET_KEY: 'sk_test_fake',
  STRIPE_WEBHOOK_SECRET: 'whsec_fake',
};

describe('Security: Environment Validation', () => {
  it('accepts a valid minimal env', () => {
    const result = envSchema.safeParse(VALID_ENV);
    expect(result.success).toBe(true);
  });

  it('rejects empty string DATABASE_URL', () => {
    const result = envSchema.safeParse({ ...VALID_ENV, DATABASE_URL: '' });
    expect(result.success).toBe(false);
    if (!result.success) {
      const dbIssue = result.error.issues.find((i) => i.path.includes('DATABASE_URL'));
      expect(dbIssue).toBeDefined();
    }
  });

  it('rejects non-URL DATABASE_URL', () => {
    const result = envSchema.safeParse({ ...VALID_ENV, DATABASE_URL: 'not-a-url' });
    expect(result.success).toBe(false);
  });

  it('rejects empty string JWT_SECRET', () => {
    const result = envSchema.safeParse({ ...VALID_ENV, JWT_SECRET: '' });
    expect(result.success).toBe(false);
    if (!result.success) {
      const jwtIssue = result.error.issues.find((i) => i.path.includes('JWT_SECRET'));
      expect(jwtIssue).toBeDefined();
    }
  });

  it('rejects JWT_SECRET shorter than 32 characters', () => {
    const result = envSchema.safeParse({ ...VALID_ENV, JWT_SECRET: 'too-short' });
    expect(result.success).toBe(false);
    if (!result.success) {
      const jwtIssue = result.error.issues.find((i) => i.path.includes('JWT_SECRET'));
      expect(jwtIssue).toBeDefined();
      expect(jwtIssue!.message).toContain('32');
    }
  });

  it('rejects empty string SUPABASE_URL (invalid URL)', () => {
    const result = envSchema.safeParse({ ...VALID_ENV, SUPABASE_URL: '' });
    expect(result.success).toBe(false);
    if (!result.success) {
      const supaIssue = result.error.issues.find((i) => i.path.includes('SUPABASE_URL'));
      expect(supaIssue).toBeDefined();
    }
  });

  it('rejects non-URL SUPABASE_URL', () => {
    const result = envSchema.safeParse({ ...VALID_ENV, SUPABASE_URL: 'not-a-url' });
    expect(result.success).toBe(false);
  });

  it('rejects missing required DATABASE_URL', () => {
    const { DATABASE_URL, ...envWithout } = VALID_ENV;
    const result = envSchema.safeParse(envWithout);
    expect(result.success).toBe(false);
  });

  it('rejects missing required JWT_SECRET', () => {
    const { JWT_SECRET, ...envWithout } = VALID_ENV;
    const result = envSchema.safeParse(envWithout);
    expect(result.success).toBe(false);
  });

  it('rejects missing required STRIPE_SECRET_KEY', () => {
    const { STRIPE_SECRET_KEY, ...envWithout } = VALID_ENV;
    const result = envSchema.safeParse(envWithout);
    expect(result.success).toBe(false);
  });

  it('rejects missing required STRIPE_WEBHOOK_SECRET', () => {
    const { STRIPE_WEBHOOK_SECRET, ...envWithout } = VALID_ENV;
    const result = envSchema.safeParse(envWithout);
    expect(result.success).toBe(false);
  });

  it('rejects invalid NODE_ENV value', () => {
    const result = envSchema.safeParse({ ...VALID_ENV, NODE_ENV: 'invalid' });
    expect(result.success).toBe(false);
  });

  it('accepts valid SUPABASE_URL when provided', () => {
    const result = envSchema.safeParse({
      ...VALID_ENV,
      SUPABASE_URL: 'https://project.supabase.co',
    });
    expect(result.success).toBe(true);
  });

  it('rejects ENCRYPTION_KEY with wrong length', () => {
    const result = envSchema.safeParse({ ...VALID_ENV, ENCRYPTION_KEY: 'too-short' });
    expect(result.success).toBe(false);
    if (!result.success) {
      const encIssue = result.error.issues.find((i) => i.path.includes('ENCRYPTION_KEY'));
      expect(encIssue).toBeDefined();
      expect(encIssue!.message).toContain('64');
    }
  });
});
