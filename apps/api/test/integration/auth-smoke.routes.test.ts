/**
 * Auth Smoke Route Tests
 *
 * Lightweight HTTP-layer tests for /api/auth/* endpoints.
 * Services are mocked at the module level — no real DB or Supabase calls.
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
// Hoisted mocks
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

vi.mock('../../src/infrastructure/http/csrf.js', () => ({
  generateCsrfToken: vi.fn(() => 'mock-csrf-token'),
  buildCsrfCookie: vi.fn(() => 'dl_csrf_token=mock-csrf-token; SameSite=Lax; Path=/; Max-Age=3600'),
  CSRF_COOKIE_NAME: 'dl_csrf_token',
  CSRF_HEADER_NAME: 'x-csrf-token',
  createCsrfMiddleware: vi.fn(() => async () => {}),
}));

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

vi.mock('../../src/infrastructure/auth/index.js', () => ({
  requireAuth: async (req: any, reply: any) => {
    if (!req.user) {
      reply.status(401).send({ error: 'Not authenticated' });
      throw new Error('Not authenticated');
    }
  },
}));

vi.mock('../../src/infrastructure/tenant/context.js', () => ({
  requireTenantContext: () => async (req: any) => {
    if (!req.user) throw Object.assign(new Error('Auth'), { statusCode: 401 });
    req.tenant = {
      organizationId: req.user.organizationId || 'test-org-id',
      userId: req.user.id || req.user.sub,
      role: req.user.role || 'owner',
    };
  },
  invalidateOrganizationMembershipCache: vi.fn(),
}));

vi.mock('../../src/infrastructure/audit/middleware.js', () => ({
  auditLog: () => async () => {},
}));

vi.mock('../../src/infrastructure/http/idempotency.js', () => ({
  requireIdempotencyKey: () => async () => {},
}));

// ---------------------------------------------------------------------------
// Imports (after mocks)
// ---------------------------------------------------------------------------
import { createAuthMiddleware } from '../../src/infrastructure/auth/middleware.js';
import { DomainError } from '../../src/infrastructure/errors/index.js';
import { authRoutes } from '../../src/modules/auth/routes.js';

// ---------------------------------------------------------------------------
// Environment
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
// Setup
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

const ORG_ID = 'test-org-id';

function ownerToken() {
  return createTestToken({
    sub: 'user-1',
    email: 'owner@example.com',
    organizationId: ORG_ID,
    organization_id: ORG_ID,
    role: 'owner',
  } as any);
}

// ---------------------------------------------------------------------------
// POST /api/auth/login
// ---------------------------------------------------------------------------
describe('POST /api/auth/login', () => {
  it('200 on valid credentials', async () => {
    mockSupabaseAuth.signInWithPassword.mockResolvedValueOnce({
      data: {
        user: { id: 'user-1', email: 'test@example.com', user_metadata: { name: 'Test' } },
        session: {
          access_token: 'access-tok',
          refresh_token: 'refresh-tok',
          expires_in: 3600,
        },
      },
      error: null,
    });
    mockPool.query.mockResolvedValue({ rows: [{ organization_id: ORG_ID }] });

    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test@example.com', password: 'password123' }),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.accessToken).toBe('access-tok');
    expect(body.data.refreshToken).toBe('refresh-tok');
    expect(body.data.user).toBeDefined();
  });

  it('401 on invalid credentials', async () => {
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

  it('400 on missing email/password', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    expect(res.statusCode).toBe(400);
  });

  it('400 on invalid email format', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email', password: 'password123' }),
    });

    expect(res.statusCode).toBe(400);
  });
});

// ---------------------------------------------------------------------------
// POST /api/auth/register
// ---------------------------------------------------------------------------
describe('POST /api/auth/register', () => {
  it('201 on valid registration', async () => {
    mockSupabaseAuth.signUp.mockResolvedValueOnce({
      data: {
        user: { id: 'new-user', email: 'new@example.com', user_metadata: { name: 'New User' } },
        session: null,
      },
      error: null,
    });
    mockPool.query.mockResolvedValue({ rows: [] });

    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'new@example.com', password: 'password123', name: 'New User' }),
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.data.message).toContain('Account created');
    expect(body.data.redirectTo).toBe('/verify-email');
  });

  it('400 on invalid email', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'bad-email', password: 'password123' }),
    });

    expect(res.statusCode).toBe(400);
  });

  it('400 on missing fields', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    expect(res.statusCode).toBe(400);
  });

  it('400 on short password', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test@example.com', password: 'short' }),
    });

    expect(res.statusCode).toBe(400);
  });
});

// ---------------------------------------------------------------------------
// GET /api/auth/me
// ---------------------------------------------------------------------------
describe('GET /api/auth/me', () => {
  it('401 without token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
    });

    expect(res.statusCode).toBe(401);
  });

  it('200 with valid token', async () => {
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
    expect(body.data.verificationStatus).toBeDefined();
  });

  it('401 with expired token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { Authorization: `Bearer ${createExpiredToken()}` },
    });

    expect(res.statusCode).toBe(401);
  });
});

// ---------------------------------------------------------------------------
// POST /api/auth/refresh
// ---------------------------------------------------------------------------
describe('POST /api/auth/refresh', () => {
  it('200 with valid refresh token', async () => {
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
    expect(body.data.refreshToken).toBe('refreshed-refresh');
    expect(body.data.tokenType).toBe('Bearer');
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

  it('400 with no refresh token provided', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/refresh',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().code).toBe('MISSING_REFRESH_TOKEN');
  });
});
