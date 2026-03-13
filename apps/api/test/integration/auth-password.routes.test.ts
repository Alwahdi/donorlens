/**
 * Change Password Route Integration Tests
 *
 * Tests POST /api/auth/change-password using Fastify inject().
 * Supabase client and DB pool are mocked.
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
const { mockSupabaseAuth, mockSupabase, mockPool, mockAdminClient } = vi.hoisted(() => {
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
  const mockAdminAuth = {
    updateUserById: vi.fn(),
  };
  const mockAdminClient = { auth: { admin: mockAdminAuth } };
  return { mockSupabaseAuth, mockSupabase, mockPool, mockAdminClient };
});

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn((_url: string, key: string) => {
    if (key === 'test-service-role-key') return mockAdminClient;
    return mockSupabase;
  }),
}));

vi.mock('../../src/infrastructure/database/client.js', () => ({
  pool: mockPool,
}));

vi.mock('../../src/infrastructure/auth/blocklist.js', () => ({
  blockToken: vi.fn().mockResolvedValue(undefined),
  revokeAllUserTokens: vi.fn().mockResolvedValue(undefined),
  isBlocked: vi.fn().mockResolvedValue(false),
  isTokenBlocked: vi.fn().mockResolvedValue(false),
  isUserTokenRevoked: vi.fn().mockResolvedValue(false),
  initBlocklist: vi.fn(),
}));

vi.mock('../../src/infrastructure/http/csrf.js', () => ({
  createCsrfMiddleware: vi.fn(() => async () => {}),
  generateCsrfToken: vi.fn(() => 'mock-csrf'),
  buildCsrfCookie: vi.fn(() => ''),
  CSRF_COOKIE_NAME: 'dl_csrf_token',
  CSRF_HEADER_NAME: 'x-csrf-token',
}));

vi.mock('../../src/infrastructure/http/rate-limit.js', () => ({
  authRateLimitConfig: {},
  globalRateLimitConfig: {},
}));

vi.mock('../../src/infrastructure/events/bus.js', () => ({
  eventBus: { publish: vi.fn().mockResolvedValue(undefined) },
}));

vi.mock('../../src/infrastructure/events/domain-events.js', () => ({
  DomainEvents: {
    PASSWORD_CHANGED: 'password.changed',
    USER_REGISTERED: 'user.registered',
    USER_LOGIN: 'user.login',
    USER_LOGOUT: 'user.logout',
    PASSWORD_RESET_REQUESTED: 'password.reset_requested',
    MFA_ENABLED: 'mfa.enabled',
    MFA_DISABLED: 'mfa.disabled',
  },
}));

vi.mock('../../src/infrastructure/env.js', () => ({
  env: {
    NODE_ENV: 'test',
    PORT: '3001',
    DATABASE_URL: 'postgresql://localhost:5432/test',
    DATABASE_SSL: 'false',
    JWT_SECRET: 'test-jwt-secret-at-least-32-chars-long',
    SUPABASE_URL: 'https://test.supabase.co',
    SUPABASE_ANON_KEY: 'test-anon-key',
    SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key',
    LOG_LEVEL: 'silent',
  },
}));

import { createAuthMiddleware } from '../../src/infrastructure/auth/middleware.js';
import { authRoutes } from '../../src/modules/auth/routes.js';

// ---------------------------------------------------------------------------
// Build test app with auth routes
// ---------------------------------------------------------------------------
let app: FastifyInstance;

beforeAll(async () => {
  process.env.SUPABASE_URL = 'https://test.supabase.co';
  process.env.SUPABASE_ANON_KEY = 'test-anon-key';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';

  app = Fastify({ logger: false });
  app.addHook(
    'onRequest',
    createAuthMiddleware({
      secret: TEST_JWT_SECRET,
      issuer: TEST_JWT_ISSUER,
      publicPaths: [
        '/api/auth/login',
        '/api/auth/register',
        '/api/auth/refresh',
        '/api/auth/forgot-password',
        '/api/auth/verify-email',
        '/api/auth/resend-verification',
      ],
    })
  );
  app.setErrorHandler((error, _request, reply) => {
    if (error.name === 'ZodError' || (error as any).issues) {
      return reply
        .status(422)
        .send({ error: { message: 'Validation failed', issues: (error as any).issues } });
    }
    const statusCode = (error as any).statusCode;
    if (statusCode && statusCode >= 400 && statusCode < 500) {
      return reply.status(statusCode).send({ error: { message: error.message } });
    }
    return reply.status(500).send({ error: { message: error.message } });
  });
  await app.register(authRoutes);
  await app.ready();
});

afterAll(async () => {
  await app.close();
});

beforeEach(() => {
  vi.clearAllMocks();
});

function authToken() {
  return createTestToken({ sub: 'user-1', email: 'user@test.com' });
}

// ---------------------------------------------------------------------------
// POST /api/auth/change-password
// ---------------------------------------------------------------------------
describe('POST /api/auth/change-password', () => {
  it('401 without auth', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/change-password',
      headers: { 'Content-Type': 'application/json' },
      payload: { currentPassword: 'old', newPassword: 'newpassword123' },
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 changes password successfully', async () => {
    mockSupabaseAuth.signInWithPassword.mockResolvedValueOnce({ data: { user: {} }, error: null });
    mockAdminClient.auth.admin.updateUserById.mockResolvedValueOnce({
      data: { user: {} },
      error: null,
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/change-password',
      headers: { Authorization: `Bearer ${authToken()}`, 'Content-Type': 'application/json' },
      payload: { currentPassword: 'oldPassword123', newPassword: 'newPassword456' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.message).toContain('Password changed');
  });

  it('400 with wrong current password', async () => {
    mockSupabaseAuth.signInWithPassword.mockResolvedValueOnce({
      data: null,
      error: { message: 'Invalid login credentials' },
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/change-password',
      headers: { Authorization: `Bearer ${authToken()}`, 'Content-Type': 'application/json' },
      payload: { currentPassword: 'wrongPassword', newPassword: 'newPassword456' },
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().code).toBe('INVALID_PASSWORD');
  });

  it('400 when password update fails', async () => {
    mockSupabaseAuth.signInWithPassword.mockResolvedValueOnce({ data: { user: {} }, error: null });
    mockAdminClient.auth.admin.updateUserById.mockResolvedValueOnce({
      data: null,
      error: { message: 'Password too weak' },
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/change-password',
      headers: { Authorization: `Bearer ${authToken()}`, 'Content-Type': 'application/json' },
      payload: { currentPassword: 'oldPassword123', newPassword: 'weak' },
    });

    expect(res.statusCode).toBe(400);
  });

  it('400 with missing currentPassword', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/change-password',
      headers: { Authorization: `Bearer ${authToken()}`, 'Content-Type': 'application/json' },
      payload: { newPassword: 'newPassword456' },
    });

    expect(res.statusCode).toBe(400);
  });

  it('400 with too short newPassword', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/change-password',
      headers: { Authorization: `Bearer ${authToken()}`, 'Content-Type': 'application/json' },
      payload: { currentPassword: 'oldPassword123', newPassword: 'short' },
    });

    expect(res.statusCode).toBe(400);
  });
});
