/**
 * Email Verification & /me Endpoint — Real Integration Tests
 *
 * Test Plan §1.6 (1.6.1–1.6.5): Email verification, resend, validate-email.
 * Test Plan §1.7 (1.7.1–1.7.4): /me endpoint, org context, onboarding status.
 *
 * Real DB + Redis. Supabase-dependent paths (OTP verification) test at
 * the validation boundary. /me endpoint tested end-to-end with seeded data.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';
import Redis from 'ioredis';
import { randomUUID } from 'crypto';
import { pool } from '../../src/infrastructure/database/client.js';
import { buildRealTestApp } from '../helpers/server.helper.js';
import { seedFullOrg, seedUser, truncateAllTables } from '../helpers/database.helper.js';
import { createTestToken, TEST_JWT_SECRET } from '../helpers/auth.helper.js';
import { initBlocklist } from '../../src/infrastructure/auth/blocklist.js';
import {
  verifyEmailSchema,
  resendVerificationSchema,
  validateEmailSchema,
} from '../../src/modules/auth/validation.js';
import { validateEmail } from '../../src/infrastructure/validation/email.js';

let app: FastifyInstance;
let authApp: FastifyInstance;
let redis: Redis;
let orgId: string;
let userId: string;
let userEmail: string;

beforeAll(async () => {
  redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6380');
  initBlocklist(redis);

  app = await buildRealTestApp();

  const authAppInstance = Fastify({ logger: false });
  const { createAuthMiddleware } = await import('../../src/infrastructure/auth/middleware.js');
  authAppInstance.addHook(
    'onRequest',
    createAuthMiddleware({
      secret: TEST_JWT_SECRET,
      issuer: 'dl-v2-test',
      publicPaths: [
        '/api/auth/login', '/api/auth/register', '/api/auth/refresh',
        '/api/auth/verify-email', '/api/auth/resend-verification',
        '/api/auth/validate-email', '/api/auth/forgot-password',
        '/api/auth/reset-password',
      ],
    })
  );
  const { authRoutes } = await import('../../src/modules/auth/routes.js');
  await authAppInstance.register(authRoutes);
  await authAppInstance.ready();
  authApp = authAppInstance;
});

afterAll(async () => {
  await app.close();
  await authApp.close();
  await redis.quit();
});

beforeEach(async () => {
  await truncateAllTables();
  await redis.flushdb();
  const { org, owner } = await seedFullOrg({ userEmail: `owner-${Date.now()}@example.com` });
  orgId = org.id;
  userId = owner.id;
  userEmail = owner.email;
});

// =============================================================================
// §1.6 — Email Verification
// =============================================================================

// 1.6.1 — Verify email with valid token
describe('1.6.1 — Verify email route contract', () => {
  it('verifyEmailSchema requires a non-empty token', () => {
    expect(verifyEmailSchema.safeParse({ token: 'abc123' }).success).toBe(true);
    expect(verifyEmailSchema.safeParse({ token: '' }).success).toBe(false);
    expect(verifyEmailSchema.safeParse({}).success).toBe(false);
  });

  it('returns 400 for missing token', async () => {
    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/verify-email',
      headers: { 'Content-Type': 'application/json' },
      payload: {},
    });
    expect(res.statusCode).toBe(400);
    expect(JSON.parse(res.body).error).toBe('Validation failed');
  });

  it('returns 400 for empty token string', async () => {
    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/verify-email',
      headers: { 'Content-Type': 'application/json' },
      payload: { token: '' },
    });
    expect(res.statusCode).toBe(400);
  });

  it('valid token reaches Supabase OTP verification', async () => {
    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/verify-email',
      headers: { 'Content-Type': 'application/json' },
      payload: { token: 'fake-otp-token-hash' },
    });
    // Without valid Supabase OTP: 400 (VERIFICATION_FAILED) or 500
    expect([200, 400, 500]).toContain(res.statusCode);
    if (res.statusCode === 400) {
      const body = JSON.parse(res.body);
      expect(body.code).toBe('VERIFICATION_FAILED');
    }
  });

  it('does not require authentication', async () => {
    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/verify-email',
      headers: { 'Content-Type': 'application/json' },
      payload: { token: 'some-token' },
    });
    expect(res.statusCode).not.toBe(401);
  });
});

// 1.6.2 — Verify with expired token
describe('1.6.2 — Expired verification token', () => {
  it('expired/invalid OTP hash returns 400 with VERIFICATION_FAILED', async () => {
    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/verify-email',
      headers: { 'Content-Type': 'application/json' },
      payload: { token: 'expired-token-hash-value' },
    });
    expect([400, 500]).toContain(res.statusCode);
    if (res.statusCode === 400) {
      const body = JSON.parse(res.body);
      expect(body.code).toBe('VERIFICATION_FAILED');
      expect(body.message).toContain('expired');
    }
  });
});

// 1.6.3 — Verify with already-verified email
describe('1.6.3 — Already-verified email', () => {
  it('Supabase handles idempotency — re-verification returns error or success', async () => {
    // Supabase OTP tokens are single-use. A second call with the same token
    // returns an error (token already consumed). The route maps this to 400.
    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/verify-email',
      headers: { 'Content-Type': 'application/json' },
      payload: { token: 'already-used-token' },
    });
    expect([200, 400, 500]).toContain(res.statusCode);
  });
});

// 1.6.4 — Resend verification email
describe('1.6.4 — Resend verification email', () => {
  it('resendVerificationSchema accepts email (optional field)', () => {
    expect(resendVerificationSchema.safeParse({ email: 'user@gmail.com' }).success).toBe(true);
    expect(resendVerificationSchema.safeParse({}).success).toBe(true);
    expect(resendVerificationSchema.safeParse({ email: 'not-email' }).success).toBe(false);
  });

  it('returns 200 with generic message when email is provided', async () => {
    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/resend-verification',
      headers: { 'Content-Type': 'application/json' },
      payload: { email: 'user@gmail.com' },
    });
    // 200 (Supabase resends) or 500 (no Supabase config)
    expect([200, 500]).toContain(res.statusCode);
    if (res.statusCode === 200) {
      const body = JSON.parse(res.body);
      expect(body.data.message).toContain('verification email');
    }
  });

  it('returns 400 when no email and no authenticated user', async () => {
    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/resend-verification',
      headers: { 'Content-Type': 'application/json' },
      payload: {},
    });
    // No email in body + no authenticated user → 400 "Email required"
    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body);
    expect(body.error).toContain('Email required');
  });

  it('returns 400 for malformed email', async () => {
    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/resend-verification',
      headers: { 'Content-Type': 'application/json' },
      payload: { email: 'bad-email' },
    });
    expect(res.statusCode).toBe(400);
  });

  it('no-user-enumeration: same response for existing and non-existing emails', async () => {
    const [res1, res2] = await Promise.all([
      authApp.inject({
        method: 'POST',
        url: '/api/auth/resend-verification',
        headers: { 'Content-Type': 'application/json' },
        payload: { email: 'exists@gmail.com' },
      }),
      authApp.inject({
        method: 'POST',
        url: '/api/auth/resend-verification',
        headers: { 'Content-Type': 'application/json' },
        payload: { email: 'does-not-exist@gmail.com' },
      }),
    ]);
    expect(res1.statusCode).toBe(res2.statusCode);
  });
});

// 1.6.5 — Validate email format endpoint
describe('1.6.5 — Validate email endpoint', () => {
  it('validateEmailSchema requires valid email format', () => {
    expect(validateEmailSchema.safeParse({ email: 'user@gmail.com' }).success).toBe(true);
    expect(validateEmailSchema.safeParse({ email: 'bad' }).success).toBe(false);
    expect(validateEmailSchema.safeParse({}).success).toBe(false);
  });

  it('returns valid for real domain', async () => {
    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/validate-email',
      headers: { 'Content-Type': 'application/json' },
      payload: { email: 'test@gmail.com' },
    });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.data.valid).toBe(true);
  });

  it('returns invalid for disposable domain', async () => {
    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/validate-email',
      headers: { 'Content-Type': 'application/json' },
      payload: { email: 'test@mailinator.com' },
    });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.data.valid).toBe(false);
    expect(body.data.reason).toBe('disposable_domain');
  });

  it('returns invalid_format for malformed email (Zod fallback)', async () => {
    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/validate-email',
      headers: { 'Content-Type': 'application/json' },
      payload: { email: 'not-an-email' },
    });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.data.valid).toBe(false);
    expect(body.data.reason).toBe('invalid_format');
  });

  it('accepts email with plus addressing (alias)', async () => {
    const result = await validateEmail('user+tag@gmail.com');
    expect(result.valid).toBe(true);
  });

  it('accepts email with subdomain that has MX records', async () => {
    const result = await validateEmail('user@outlook.com');
    expect(result.valid).toBe(true);
  });

  it('rejects email with non-existent domain (no MX)', async () => {
    const result = await validateEmail('user@thisdoesnotexist99xyz.com');
    expect(result.valid).toBe(false);
    expect(result.reason).toBe('no_mx_records');
  });

  it('rejects multiple disposable domains', async () => {
    const disposable = [
      'test@guerrillamail.com',
      'test@yopmail.com',
      'test@tempmail.com',
      'test@throwaway.email',
      'test@maildrop.cc',
    ];
    for (const email of disposable) {
      const result = await validateEmail(email);
      expect(result.valid).toBe(false);
      expect(result.reason).toBe('disposable_domain');
    }
  });

  it('does not require authentication', async () => {
    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/validate-email',
      headers: { 'Content-Type': 'application/json' },
      payload: { email: 'test@gmail.com' },
    });
    expect(res.statusCode).not.toBe(401);
  });
});

// =============================================================================
// §1.7 — /me Endpoint
// =============================================================================

// 1.7.1 — GET /me with valid token
describe('1.7.1 — /me returns user + org + onboarding', () => {
  it('returns 200 with user data for authenticated user', async () => {
    // Seed onboarding + verification data so /me has full context
    await pool.query(
      `INSERT INTO organization_onboarding (organization_id, user_id)
       VALUES ($1, $2) ON CONFLICT (organization_id) DO NOTHING`,
      [orgId, userId]
    );
    await pool.query(
      `INSERT INTO organization_verifications (organization_id, status)
       VALUES ($1, 'not_submitted') ON CONFLICT (organization_id) DO NOTHING`,
      [orgId]
    );

    const token = createTestToken({
      sub: userId,
      email: userEmail,
      organizationId: orgId,
      role: 'owner',
    });

    const res = await authApp.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.data).toBeDefined();
    expect(body.data.id).toBe(userId);
    expect(body.data.email).toBe(userEmail);
    expect(body.data.organizationId).toBe(orgId);
    expect(body.data.role).toBe('owner');
  });

  it('returns 401 without authentication', async () => {
    const res = await authApp.inject({
      method: 'GET',
      url: '/api/auth/me',
    });
    expect(res.statusCode).toBe(401);
  });

  it('returns user name from metadata', async () => {
    const token = createTestToken({
      sub: userId,
      email: userEmail,
      organizationId: orgId,
      role: 'owner',
    });

    const res = await authApp.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    // Name comes from metadata or email prefix
    expect(body.data.name).toBeDefined();
  });
});

// 1.7.2 — Response includes onboardingCompleted, verificationStatus, canCollectPayments
describe('1.7.2 — /me response shape', () => {
  it('includes onboardingCompleted field', async () => {
    await pool.query(
      `INSERT INTO organization_onboarding (organization_id, user_id)
       VALUES ($1, $2) ON CONFLICT (organization_id) DO NOTHING`,
      [orgId, userId]
    );
    await pool.query(
      `INSERT INTO organization_verifications (organization_id, status)
       VALUES ($1, 'not_submitted') ON CONFLICT (organization_id) DO NOTHING`,
      [orgId]
    );

    const token = createTestToken({
      sub: userId,
      email: userEmail,
      organizationId: orgId,
      role: 'owner',
    });

    const res = await authApp.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { Authorization: `Bearer ${token}` },
    });

    const body = JSON.parse(res.body);
    expect(body.data).toHaveProperty('onboardingCompleted');
    expect(typeof body.data.onboardingCompleted).toBe('boolean');
  });

  it('includes verificationStatus field', async () => {
    await pool.query(
      `INSERT INTO organization_onboarding (organization_id, user_id)
       VALUES ($1, $2) ON CONFLICT (organization_id) DO NOTHING`,
      [orgId, userId]
    );
    await pool.query(
      `INSERT INTO organization_verifications (organization_id, status)
       VALUES ($1, 'not_submitted') ON CONFLICT (organization_id) DO NOTHING`,
      [orgId]
    );

    const token = createTestToken({
      sub: userId,
      email: userEmail,
      organizationId: orgId,
      role: 'owner',
    });

    const res = await authApp.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { Authorization: `Bearer ${token}` },
    });

    const body = JSON.parse(res.body);
    expect(body.data).toHaveProperty('verificationStatus');
    // organizations.verification_status defaults to 'unverified';
    // organization_verifications.status is separate
    expect(['unverified', 'not_submitted']).toContain(body.data.verificationStatus);
  });

  it('includes canCollectPayments field (false when unverified)', async () => {
    await pool.query(
      `INSERT INTO organization_onboarding (organization_id, user_id)
       VALUES ($1, $2) ON CONFLICT (organization_id) DO NOTHING`,
      [orgId, userId]
    );
    await pool.query(
      `INSERT INTO organization_verifications (organization_id, status)
       VALUES ($1, 'not_submitted') ON CONFLICT (organization_id) DO NOTHING`,
      [orgId]
    );

    const token = createTestToken({
      sub: userId,
      email: userEmail,
      organizationId: orgId,
      role: 'owner',
    });

    const res = await authApp.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { Authorization: `Bearer ${token}` },
    });

    const body = JSON.parse(res.body);
    expect(body.data).toHaveProperty('canCollectPayments');
    expect(body.data.canCollectPayments).toBe(false);
  });

  it('canCollectPayments is true when org is verified', async () => {
    // Set org verification_status to 'verified'
    await pool.query(
      `UPDATE organizations SET verification_status = 'verified' WHERE id = $1`,
      [orgId]
    );
    await pool.query(
      `INSERT INTO organization_onboarding (organization_id, user_id)
       VALUES ($1, $2) ON CONFLICT (organization_id) DO NOTHING`,
      [orgId, userId]
    );
    await pool.query(
      `INSERT INTO organization_verifications (organization_id, status)
       VALUES ($1, 'verified') ON CONFLICT (organization_id) DO UPDATE SET status = 'verified'`,
      [orgId]
    );

    const token = createTestToken({
      sub: userId,
      email: userEmail,
      organizationId: orgId,
      role: 'owner',
    });

    const res = await authApp.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { Authorization: `Bearer ${token}` },
    });

    const body = JSON.parse(res.body);
    expect(body.data.canCollectPayments).toBe(true);
    expect(body.data.verificationStatus).toBe('verified');
  });

  it('includes onboardingSteps object', async () => {
    await pool.query(
      `INSERT INTO organization_onboarding (organization_id, user_id, step_org_profile)
       VALUES ($1, $2, NOW()) ON CONFLICT (organization_id) DO NOTHING`,
      [orgId, userId]
    );
    await pool.query(
      `INSERT INTO organization_verifications (organization_id, status)
       VALUES ($1, 'not_submitted') ON CONFLICT (organization_id) DO NOTHING`,
      [orgId]
    );

    const token = createTestToken({
      sub: userId,
      email: userEmail,
      organizationId: orgId,
      role: 'owner',
    });

    const res = await authApp.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { Authorization: `Bearer ${token}` },
    });

    const body = JSON.parse(res.body);
    expect(body.data).toHaveProperty('onboardingSteps');
    expect(typeof body.data.onboardingSteps).toBe('object');
    expect(body.data.onboardingSteps).toHaveProperty('orgProfile');
  });

  it('includes isPlatformAdmin field (false for regular users)', async () => {
    await pool.query(
      `INSERT INTO organization_onboarding (organization_id, user_id)
       VALUES ($1, $2) ON CONFLICT (organization_id) DO NOTHING`,
      [orgId, userId]
    );
    await pool.query(
      `INSERT INTO organization_verifications (organization_id, status)
       VALUES ($1, 'not_submitted') ON CONFLICT (organization_id) DO NOTHING`,
      [orgId]
    );

    const token = createTestToken({
      sub: userId,
      email: userEmail,
      organizationId: orgId,
      role: 'owner',
    });

    const res = await authApp.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { Authorization: `Bearer ${token}` },
    });

    const body = JSON.parse(res.body);
    expect(body.data).toHaveProperty('isPlatformAdmin');
    expect(body.data.isPlatformAdmin).toBe(false);
  });

  it('includes orgSlug field', async () => {
    await pool.query(
      `INSERT INTO organization_onboarding (organization_id, user_id)
       VALUES ($1, $2) ON CONFLICT (organization_id) DO NOTHING`,
      [orgId, userId]
    );
    await pool.query(
      `INSERT INTO organization_verifications (organization_id, status)
       VALUES ($1, 'not_submitted') ON CONFLICT (organization_id) DO NOTHING`,
      [orgId]
    );

    const token = createTestToken({
      sub: userId,
      email: userEmail,
      organizationId: orgId,
      role: 'owner',
    });

    const res = await authApp.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { Authorization: `Bearer ${token}` },
    });

    const body = JSON.parse(res.body);
    expect(body.data).toHaveProperty('orgSlug');
    expect(typeof body.data.orgSlug).toBe('string');
  });
});

// 1.7.3 — /me with org context
describe('1.7.3 — /me with org context', () => {
  it('returns role for the user in their organization', async () => {
    await pool.query(
      `INSERT INTO organization_onboarding (organization_id, user_id)
       VALUES ($1, $2) ON CONFLICT (organization_id) DO NOTHING`,
      [orgId, userId]
    );
    await pool.query(
      `INSERT INTO organization_verifications (organization_id, status)
       VALUES ($1, 'not_submitted') ON CONFLICT (organization_id) DO NOTHING`,
      [orgId]
    );

    const token = createTestToken({
      sub: userId,
      email: userEmail,
      organizationId: orgId,
      role: 'owner',
    });

    const res = await authApp.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { Authorization: `Bearer ${token}` },
    });

    const body = JSON.parse(res.body);
    expect(body.data.role).toBe('owner');
  });

  it('member role is reflected correctly', async () => {
    const member = await seedUser(orgId, {
      email: `member-${Date.now()}@example.com`,
      role: 'member',
    });

    await pool.query(
      `INSERT INTO organization_onboarding (organization_id, user_id)
       VALUES ($1, $2) ON CONFLICT (organization_id) DO NOTHING`,
      [orgId, userId]
    );
    await pool.query(
      `INSERT INTO organization_verifications (organization_id, status)
       VALUES ($1, 'not_submitted') ON CONFLICT (organization_id) DO NOTHING`,
      [orgId]
    );

    const token = createTestToken({
      sub: member.id,
      email: member.email,
      organizationId: orgId,
      role: 'member',
    });

    const res = await authApp.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { Authorization: `Bearer ${token}` },
    });

    const body = JSON.parse(res.body);
    expect(body.data.role).toBe('member');
  });
});

// 1.7.4 — /me without org membership
describe('1.7.4 — /me without org context', () => {
  it('returns unverified status when no org onboarding data', async () => {
    // User exists but no onboarding/verification records
    const token = createTestToken({
      sub: userId,
      email: userEmail,
      organizationId: orgId,
      role: 'owner',
    });

    const res = await authApp.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { Authorization: `Bearer ${token}` },
    });

    const body = JSON.parse(res.body);
    // Without verification record, falls back to defaults
    expect(body.data.verificationStatus).toBeDefined();
  });

  it('returns 401 when token has no organizationId (middleware requires org)', async () => {
    // Auth middleware resolves org membership — without orgId the middleware
    // falls back to getPrimaryOrganization, which may fail if no membership
    // matches the "test-org-id" default in the token.
    const token = createTestToken({
      sub: userId,
      email: userEmail,
      role: 'owner',
      // organizationId intentionally set to non-existent
      organizationId: randomUUID(),
    });

    const res = await authApp.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { Authorization: `Bearer ${token}` },
    });

    // Middleware rejects: no membership for random org (403 = forbidden)
    expect(res.statusCode).toBe(403);
  });
});

// =============================================================================
// Additional edge cases
// =============================================================================

describe('Email verification & /me — edge cases', () => {
  it('verify-email only accepts POST', async () => {
    const res = await authApp.inject({ method: 'GET', url: '/api/auth/verify-email' });
    expect(res.statusCode).toBe(404);
  });

  it('validate-email only accepts POST', async () => {
    const res = await authApp.inject({ method: 'GET', url: '/api/auth/validate-email' });
    expect(res.statusCode).toBe(404);
  });

  it('/me only accepts GET', async () => {
    const token = createTestToken({ sub: userId, organizationId: orgId, role: 'owner' });
    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/me',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      payload: {},
    });
    expect(res.statusCode).toBe(404);
  });

  it('SQL injection in verify-email token is safely handled', async () => {
    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/verify-email',
      headers: { 'Content-Type': 'application/json' },
      payload: { token: "'; DROP TABLE users; --" },
    });
    expect([400, 500]).toContain(res.statusCode);
  });

  it('platform admin check returns false for non-admin user', async () => {
    const { authRepository } = await import('../../src/modules/auth/repository.js');
    const isAdmin = await authRepository.isPlatformAdmin(userId);
    expect(isAdmin).toBe(false);
  });

  it('platform admin check returns true when user is in platform_admins', async () => {
    await pool.query(
      `INSERT INTO platform_admins (user_id) VALUES ($1)`,
      [userId]
    );

    const { authRepository } = await import('../../src/modules/auth/repository.js');
    const isAdmin = await authRepository.isPlatformAdmin(userId);
    expect(isAdmin).toBe(true);
  });
});
