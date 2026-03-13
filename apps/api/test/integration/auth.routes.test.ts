/**
 * Auth Routes Integration Tests
 *
 * Tests the full HTTP pipeline for /api/auth/* using Fastify inject().
 * Supabase client and DB pool are mocked — no real external calls.
 * Builds a local test app since authRoutes are not in the shared buildTestApp.
 */

import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';
import {
  createTestToken,
  createExpiredToken,
  TEST_JWT_SECRET,
  TEST_JWT_ISSUER,
} from '../helpers/auth.helper.js';

// ---------------------------------------------------------------------------
// Hoisted mocks (available to vi.mock factories)
// ---------------------------------------------------------------------------
const { mockSupabaseAuth, mockSupabase, mockPool } = vi.hoisted(() => {
  const mockSupabaseAuth = {
    signUp: vi.fn(),
    signInWithPassword: vi.fn(),
    signOut: vi.fn(),
    refreshSession: vi.fn(),
    resetPasswordForEmail: vi.fn(),
    updateUser: vi.fn(),
    verifyOtp: vi.fn(),
    resend: vi.fn(),
  };
  const mockSupabase = { auth: mockSupabaseAuth };
  const mockPool = { query: vi.fn() };
  return { mockSupabaseAuth, mockSupabase, mockPool };
});

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(() => mockSupabase),
}));

vi.mock('../../src/infrastructure/database/client.js', () => ({
  pool: mockPool,
}));

// ---------------------------------------------------------------------------
// Auth blocklist mock
// ---------------------------------------------------------------------------
vi.mock('../../src/infrastructure/auth/blocklist.js', async (importOriginal) => {
  const actual = (await importOriginal()) as any;
  return {
    ...actual,
    blockToken: vi.fn(),
    revokeAllUserTokens: vi.fn(),
    isBlocked: vi.fn().mockResolvedValue(false),
    isTokenBlocked: vi.fn().mockResolvedValue(false),
    isUserTokenRevoked: vi.fn().mockResolvedValue(false),
    initBlocklist: vi.fn(),
  };
});

// ---------------------------------------------------------------------------
// CSRF mock
// ---------------------------------------------------------------------------
vi.mock('../../src/infrastructure/http/csrf.js', () => ({
  generateCsrfToken: vi.fn(() => 'mock-csrf-token'),
  buildCsrfCookie: vi.fn(() => 'dl_csrf_token=mock-csrf-token; SameSite=Lax; Path=/; Max-Age=3600'),
  CSRF_COOKIE_NAME: 'dl_csrf_token',
  CSRF_HEADER_NAME: 'x-csrf-token',
  createCsrfMiddleware: vi.fn(() => async () => {}),
}));

// ---------------------------------------------------------------------------
// Rate limit mock (no-op in tests)
// ---------------------------------------------------------------------------
vi.mock('../../src/infrastructure/http/rate-limit.js', () => ({
  authRateLimitConfig: {},
  globalRateLimitConfig: {},
}));

vi.mock('../../src/infrastructure/security/turnstile.js', () => ({
  verifyTurnstile: vi.fn(async () => {}),
}));

vi.mock('../../src/infrastructure/cache/index.js', () => ({
  cache: { get: vi.fn(), set: vi.fn(), delete: vi.fn(), getOrSet: vi.fn() },
  createCacheService: vi.fn(),
}));

// ---------------------------------------------------------------------------
// requireAuth mock — trusts the global createAuthMiddleware hook
// ---------------------------------------------------------------------------
vi.mock('../../src/infrastructure/auth/index.js', () => ({
  requireAuth: async (req: any, reply: any) => {
    if (!req.user) {
      reply.status(401).send({ error: 'Not authenticated' });
      throw new Error('Not authenticated');
    }
  },
}));

import { createAuthMiddleware } from '../../src/infrastructure/auth/middleware.js';
import { DomainError } from '../../src/infrastructure/errors/index.js';
import { authRoutes } from '../../src/modules/auth/routes.js';

// ---------------------------------------------------------------------------
// Environment setup
// ---------------------------------------------------------------------------
process.env.SUPABASE_URL = 'https://test.supabase.co';
process.env.SUPABASE_ANON_KEY = 'test-anon-key';
process.env.FRONTEND_URL = 'http://localhost:3000';

// ---------------------------------------------------------------------------
// Local test app builder
// ---------------------------------------------------------------------------
const PUBLIC_PATHS = [
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/refresh',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
  '/api/auth/verify-email',
  '/api/auth/resend-verification',
];

async function buildLocalTestApp(): Promise<FastifyInstance> {
  const app = Fastify({ logger: false });

  app.addHook(
    'onRequest',
    createAuthMiddleware({
      secret: TEST_JWT_SECRET,
      issuer: TEST_JWT_ISSUER,
      publicPaths: PUBLIC_PATHS,
    })
  );

  app.setErrorHandler((error, _request, reply) => {
    if (DomainError.isDomainError(error)) {
      const de = error as DomainError;
      return reply.status(de.statusCode).send(de.toResponse());
    }
    if (error.name === 'ZodError' || (error as any).issues) {
      return reply.status(422).send({
        error: {
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          issues: (error as any).issues,
        },
      });
    }
    const statusCode = (error as any).statusCode;
    if (statusCode && statusCode >= 400 && statusCode < 500) {
      return reply
        .status(statusCode)
        .send({ error: { message: error.message, code: 'HTTP_ERROR' } });
    }
    return reply.status(500).send({ error: { message: error.message, code: 'INTERNAL_ERROR' } });
  });

  await app.register(authRoutes);
  await app.ready();
  return app;
}

// ---------------------------------------------------------------------------
// Test setup
// ---------------------------------------------------------------------------
let app: FastifyInstance;

beforeAll(async () => {
  app = await buildLocalTestApp();
});

afterAll(async () => {
  await app.close();
});

beforeEach(() => {
  vi.clearAllMocks();
});

function ownerToken() {
  return createTestToken({
    sub: 'user-1',
    email: 'owner@example.com',
    organizationId: 'test-org-id',
    organization_id: 'test-org-id',
    role: 'owner',
  } as any);
}

// ---------------------------------------------------------------------------
// POST /api/auth/register
// ---------------------------------------------------------------------------
describe('POST /api/auth/register', () => {
  it('400 with invalid email', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email', password: 'password123' }),
    });

    expect(res.statusCode).toBe(400);
  });

  it('400 with short password', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test@example.com', password: 'short' }),
    });

    expect(res.statusCode).toBe(400);
  });

  it('201 success — account created, redirects to login', async () => {
    mockSupabaseAuth.signUp.mockResolvedValueOnce({
      data: {
        user: { id: 'new-user-id', email: 'new@example.com', user_metadata: { name: 'New' } },
        session: {
          access_token: 'access-tok',
          refresh_token: 'refresh-tok',
          expires_in: 3600,
        },
      },
      error: null,
    });
    mockPool.query.mockResolvedValue({ rows: [] });

    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'new@example.com', password: 'password123', name: 'New' }),
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.data.message).toContain('Account created');
    expect(body.data.redirectTo).toBe('/verify-email');
  });

  it('201 when email confirmation required (no session)', async () => {
    mockSupabaseAuth.signUp.mockResolvedValueOnce({
      data: {
        user: { id: 'pending-user', email: 'pending@example.com' },
        session: null,
      },
      error: null,
    });
    mockPool.query.mockResolvedValue({ rows: [] });

    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'pending@example.com', password: 'password123' }),
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.data.message).toContain('Account created');
  });

  it('400 with generic message when user already registered (prevents email enumeration)', async () => {
    mockSupabaseAuth.signUp.mockResolvedValueOnce({
      data: { user: null, session: null },
      error: { message: 'User already registered', code: 'user_already_exists' },
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'dupe@example.com', password: 'password123' }),
    });

    expect(res.statusCode).toBe(400);
  });
});

// ---------------------------------------------------------------------------
// POST /api/auth/login
// ---------------------------------------------------------------------------
describe('POST /api/auth/login', () => {
  it('400 with missing fields', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    expect(res.statusCode).toBe(400);
  });

  it('401 with bad credentials', async () => {
    mockSupabaseAuth.signInWithPassword.mockResolvedValueOnce({
      data: { user: null, session: null },
      error: { message: 'Invalid login credentials' },
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test@example.com', password: 'wrongpass' }),
    });

    expect(res.statusCode).toBe(401);
  });

  it('200 success with cookies', async () => {
    mockSupabaseAuth.signInWithPassword.mockResolvedValueOnce({
      data: {
        user: { id: 'user-1', email: 'test@example.com', user_metadata: { name: 'Test' } },
        session: {
          access_token: 'new-access',
          refresh_token: 'new-refresh',
          expires_in: 3600,
        },
      },
      error: null,
    });
    mockPool.query.mockResolvedValue({ rows: [{ organization_id: 'org-1' }] });

    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test@example.com', password: 'password123' }),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.accessToken).toBe('new-access');
    expect(body.data.user.email).toBe('test@example.com');
    const cookies = res.headers['set-cookie'];
    expect(cookies).toBeDefined();
  });

  it('400 with invalid email format', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-email', password: 'password123' }),
    });

    expect(res.statusCode).toBe(400);
  });
});

// ---------------------------------------------------------------------------
// POST /api/auth/logout
// ---------------------------------------------------------------------------
describe('POST /api/auth/logout', () => {
  it('401 with no auth', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
    });

    expect(res.statusCode).toBe(401);
  });

  it('204 with valid token and clears cookies', async () => {
    mockSupabaseAuth.signOut.mockResolvedValueOnce({ error: null });

    const token = ownerToken();
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(204);
    const cookies = res.headers['set-cookie'];
    expect(cookies).toBeDefined();
    // Verify cookies are cleared (Max-Age=0)
    const cookieArr = Array.isArray(cookies) ? cookies : [cookies];
    const hasCleared = cookieArr.some((c: string) => c.includes('Max-Age=0'));
    expect(hasCleared).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// GET /api/auth/me
// ---------------------------------------------------------------------------
describe('GET /api/auth/me', () => {
  it('401 with no auth', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
    });

    expect(res.statusCode).toBe(401);
  });

  it('200 with user data', async () => {
    // Mock: 1) platform_admins check, 2) org verification, 3) onboarding
    mockPool.query
      .mockResolvedValueOnce({ rows: [{ is_admin: false }] })
      .mockResolvedValueOnce({
        rows: [{ verification_status: 'verified', slug: 'test-org' }],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            is_complete: true,
            step_org_profile: '2024-01-01',
            step_nonprofit_details: '2024-01-01',
            step_address: '2024-01-01',
            step_leadership: '2024-01-01',
            step_review_submit: '2024-01-01',
          },
        ],
      });

    const res = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.email).toBe('owner@example.com');
    expect(body.data.verificationStatus).toBe('verified');
    expect(body.data.onboardingCompleted).toBe(true);
    expect(body.data.canCollectPayments).toBe(true);
  });

  it('200 with unverified org defaults', async () => {
    // Mock: 1) platform_admins check, 2) org query (empty), 3) onboarding query (empty)
    mockPool.query
      .mockResolvedValueOnce({ rows: [{ is_admin: false }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    const res = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.verificationStatus).toBe('unverified');
    expect(body.data.canCollectPayments).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// POST /api/auth/refresh
// ---------------------------------------------------------------------------
describe('POST /api/auth/refresh', () => {
  it('400 with no refresh token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/refresh',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    expect(res.statusCode).toBe(400);
  });

  it('401 with invalid refresh token', async () => {
    mockSupabaseAuth.refreshSession.mockResolvedValueOnce({
      data: { session: null },
      error: { message: 'Invalid refresh token' },
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/refresh',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: 'invalid-token' }),
    });

    expect(res.statusCode).toBe(401);
  });

  it('200 with valid refresh token in body', async () => {
    mockSupabaseAuth.refreshSession.mockResolvedValueOnce({
      data: {
        session: {
          access_token: 'refreshed-access',
          refresh_token: 'refreshed-refresh',
          expires_in: 3600,
        },
      },
      error: null,
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/refresh',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: 'valid-refresh-token' }),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.accessToken).toBe('refreshed-access');
  });

  it('200 with refresh token from cookie', async () => {
    mockSupabaseAuth.refreshSession.mockResolvedValueOnce({
      data: {
        session: {
          access_token: 'cookie-access',
          refresh_token: 'cookie-refresh',
          expires_in: 3600,
        },
      },
      error: null,
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/refresh',
      headers: {
        'Content-Type': 'application/json',
        Cookie: 'dl_refresh_token=cookie-rt-value',
      },
      body: JSON.stringify({}),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.accessToken).toBe('cookie-access');
  });
});

// ---------------------------------------------------------------------------
// POST /api/auth/forgot-password
// ---------------------------------------------------------------------------
describe('POST /api/auth/forgot-password', () => {
  it('200 always (prevents email enumeration)', async () => {
    mockSupabaseAuth.resetPasswordForEmail.mockResolvedValueOnce({ error: null });

    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/forgot-password',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'anyone@example.com' }),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.message).toContain('password reset');
  });

  it('200 even when supabase errors (no leak)', async () => {
    mockSupabaseAuth.resetPasswordForEmail.mockResolvedValueOnce({
      error: { message: 'User not found' },
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/forgot-password',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nonexistent@example.com' }),
    });

    expect(res.statusCode).toBe(200);
  });

  it('400 with invalid email', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/forgot-password',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-email' }),
    });

    expect(res.statusCode).toBe(400);
  });
});

// ---------------------------------------------------------------------------
// POST /api/auth/reset-password
// ---------------------------------------------------------------------------
describe('POST /api/auth/reset-password', () => {
  it('400 with missing fields', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/reset-password',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    expect(res.statusCode).toBe(400);
  });

  it('400 with short password', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/reset-password',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'valid-token', password: 'short' }),
    });

    expect(res.statusCode).toBe(400);
  });

  it('200 with valid token and password', async () => {
    mockSupabaseAuth.updateUser.mockResolvedValueOnce({
      data: { user: { id: 'user-1' } },
      error: null,
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/reset-password',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'valid-reset-token', password: 'newpassword123' }),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.message).toContain('reset successfully');
  });

  it('400 when supabase rejects the reset', async () => {
    mockSupabaseAuth.updateUser.mockResolvedValueOnce({
      data: { user: null },
      error: { message: 'Token expired' },
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/reset-password',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'expired-token', password: 'newpassword123' }),
    });

    expect(res.statusCode).toBe(400);
  });
});
