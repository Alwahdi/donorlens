import { describe, it, expect, vi, beforeEach } from 'vitest';

// Hoisted mocks
const { mockSupabase, mockPoolQuery } = vi.hoisted(() => {
  const mockPoolQuery = vi.fn().mockResolvedValue({ rows: [] });
  const mockSupabase = {
    auth: {
      signUp: vi.fn(),
      signInWithPassword: vi.fn(),
      signOut: vi.fn(),
      refreshSession: vi.fn(),
      resetPasswordForEmail: vi.fn(),
      updateUser: vi.fn(),
      verifyOtp: vi.fn(),
      resend: vi.fn(),
    },
  };
  return { mockSupabase, mockPoolQuery };
});

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(() => mockSupabase),
}));

vi.mock('../../../infrastructure/database/client.js', () => ({
  pool: { query: mockPoolQuery },
}));

vi.mock('../../../infrastructure/auth/index.js', () => ({
  requireAuth: async (req: any) => {
    req.user = {
      id: 'user-123',
      email: 'test@example.com',
      organizationId: 'org-123',
      role: 'owner',
      metadata: { name: 'Test User' },
    };
  },
}));

vi.mock('../../../infrastructure/auth/blocklist.js', () => ({
  blockToken: vi.fn(),
  revokeAllUserTokens: vi.fn(),
}));

vi.mock('../../../infrastructure/auth/jwt.js', () => ({
  parseExpiresIn: vi.fn(() => 3600),
}));

vi.mock('../../../infrastructure/http/csrf.js', () => ({
  generateCsrfToken: vi.fn(() => 'test-csrf-token'),
  buildCsrfCookie: vi.fn(() => 'dl_csrf_token=test-csrf-token; SameSite=Lax; Path=/'),
}));

vi.mock('../../../infrastructure/security/turnstile.js', () => ({
  verifyTurnstile: vi.fn(async () => {}),
}));

vi.mock('../../../infrastructure/cache/index.js', () => ({
  cache: { get: vi.fn(), set: vi.fn(), delete: vi.fn(), getOrSet: vi.fn() },
  createCacheService: vi.fn(),
}));

vi.mock('../../../infrastructure/http/rate-limit.js', () => ({
  authRateLimitConfig: {},
}));

vi.mock('../../../infrastructure/validation/email.js', () => ({
  validateEmail: vi.fn().mockResolvedValue({ valid: true }),
  emailValidationMessage: vi.fn(() => 'Invalid email'),
}));

vi.mock('../../../infrastructure/events/bus.js', () => ({
  eventBus: { publish: vi.fn().mockResolvedValue(undefined) },
}));

vi.mock('../../../infrastructure/events/domain-events.js', () => ({
  DomainEvents: { USER_REGISTERED: 'user.registered', PASSWORD_CHANGED: 'password.changed' },
}));

// Set env vars before importing routes
process.env.SUPABASE_URL = 'https://test.supabase.co';
process.env.SUPABASE_ANON_KEY = 'test-anon-key';
process.env.FRONTEND_URL = 'http://localhost:3000';

import Fastify from 'fastify';

describe('auth routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPoolQuery.mockResolvedValue({ rows: [] });
  });

  async function buildApp() {
    const app = Fastify();
    const { authRoutes } = await import('../routes.js');
    await app.register(authRoutes);
    await app.ready();
    return app;
  }

  // ── Register ──────────────────────────────────────────────────────────────

  describe('POST /api/auth/register', () => {
    it('returns 400 on invalid email', async () => {
      const app = await buildApp();
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/register',
        payload: { email: 'not-email', password: 'StrongPass1' },
      });

      expect(res.statusCode).toBe(400);
      expect(res.json().error).toBe('Validation failed');
    });

    it('returns 400 on short password', async () => {
      const app = await buildApp();
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/register',
        payload: { email: 'user@example.com', password: 'short' },
      });

      expect(res.statusCode).toBe(400);
      expect(res.json().error).toBe('Validation failed');
    });

    it('returns 201 with message and redirectTo on successful registration', async () => {
      mockSupabase.auth.signUp.mockResolvedValue({
        data: {
          user: { id: 'new-user-id', email: 'new@example.com', user_metadata: { name: 'New' } },
          session: {
            access_token: 'at_new',
            refresh_token: 'rt_new',
            expires_in: 3600,
          },
        },
        error: null,
      });

      const app = await buildApp();
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/register',
        payload: { email: 'new@example.com', password: 'StrongPass1', name: 'New' },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.data.message).toContain('Account created');
      expect(body.data.redirectTo).toBe('/verify-email');
    });

    it('returns 201 with message when no session (email confirmation needed)', async () => {
      mockSupabase.auth.signUp.mockResolvedValue({
        data: {
          user: { id: 'pending-user', email: 'pending@example.com' },
          session: null,
        },
        error: null,
      });

      const app = await buildApp();
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/register',
        payload: { email: 'pending@example.com', password: 'StrongPass1' },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.data.message).toContain('Account created');
      expect(body.data.redirectTo).toBe('/verify-email');
    });

    it('returns 400 with generic message when user already registered (prevents email enumeration)', async () => {
      mockSupabase.auth.signUp.mockResolvedValue({
        data: { user: null, session: null },
        error: { message: 'User already registered', code: 'user_already_exists' },
      });

      const app = await buildApp();
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/register',
        payload: { email: 'exists@example.com', password: 'StrongPass1' },
      });

      expect(res.statusCode).toBe(400);
      expect(res.json().code).toBe('REGISTRATION_FAILED');
    });
  });

  // ── Login ─────────────────────────────────────────────────────────────────

  describe('POST /api/auth/login', () => {
    it('returns 401 on bad credentials', async () => {
      mockSupabase.auth.signInWithPassword.mockResolvedValue({
        data: { user: null, session: null },
        error: { message: 'Invalid login credentials' },
      });

      const app = await buildApp();
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { email: 'bad@example.com', password: 'wrongpass' },
      });

      expect(res.statusCode).toBe(401);
      expect(res.json().error.code).toBe('INVALID_CREDENTIALS');
    });

    it('returns 200 with cookies on successful login', async () => {
      mockSupabase.auth.signInWithPassword.mockResolvedValue({
        data: {
          user: { id: 'user-login', email: 'login@example.com', user_metadata: { name: 'Login' } },
          session: {
            access_token: 'at_login',
            refresh_token: 'rt_login',
            expires_in: 3600,
          },
        },
        error: null,
      });

      mockPoolQuery
        .mockResolvedValueOnce({ rows: [] }) // INSERT users
        .mockResolvedValueOnce({ rows: [{ organization_id: 'org-existing' }] }); // existing org

      const app = await buildApp();
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { email: 'login@example.com', password: 'StrongPass1' },
      });

      expect(res.statusCode).toBe(200);
      expect(res.json().data.accessToken).toBe('at_login');
      expect(res.json().data.tokenType).toBe('Bearer');

      const cookies = res.headers['set-cookie'];
      const cookieStr = Array.isArray(cookies) ? cookies.join('; ') : cookies;
      expect(cookieStr).toContain('dl_access_token=at_login');
    });

    it('returns 400 on missing email', async () => {
      const app = await buildApp();
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { password: 'somepass' },
      });

      expect(res.statusCode).toBe(400);
    });
  });

  // ── Logout ────────────────────────────────────────────────────────────────

  describe('POST /api/auth/logout', () => {
    it('returns 204 and clears cookies', async () => {
      mockSupabase.auth.signOut.mockResolvedValue({ error: null });

      const app = await buildApp();
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/logout',
        headers: {
          cookie: 'dl_access_token=test_token; dl_refresh_token=test_refresh',
        },
      });

      expect(res.statusCode).toBe(204);

      const cookies = res.headers['set-cookie'];
      const cookieStr = Array.isArray(cookies) ? cookies.join('; ') : cookies;
      expect(cookieStr).toContain('dl_access_token=;');
      expect(cookieStr).toContain('Max-Age=0');
    });
  });

  // ── /me ───────────────────────────────────────────────────────────────────

  describe('GET /api/auth/me', () => {
    it('returns 200 with user data', async () => {
      mockPoolQuery
        .mockResolvedValueOnce({ rows: [{ is_admin: false }] }) // platform_admins query
        .mockResolvedValueOnce({
          rows: [{ verification_status: 'verified', slug: 'test-org' }],
        })
        .mockResolvedValueOnce({
          rows: [
            {
              is_complete: true,
              step_org_profile: true,
              step_nonprofit_details: true,
              step_address: true,
              step_leadership: true,
              step_review_submit: true,
            },
          ],
        });

      const app = await buildApp();
      const res = await app.inject({
        method: 'GET',
        url: '/api/auth/me',
      });

      expect(res.statusCode).toBe(200);
      const data = res.json().data;
      expect(data.id).toBe('user-123');
      expect(data.email).toBe('test@example.com');
      expect(data.verificationStatus).toBe('verified');
      expect(data.onboardingCompleted).toBe(true);
      expect(data.canCollectPayments).toBe(true);
    });

    it('returns unverified defaults when org query returns no rows', async () => {
      mockPoolQuery.mockResolvedValue({ rows: [] });

      const app = await buildApp();
      const res = await app.inject({
        method: 'GET',
        url: '/api/auth/me',
      });

      expect(res.statusCode).toBe(200);
      const data = res.json().data;
      expect(data.verificationStatus).toBe('unverified');
      expect(data.onboardingCompleted).toBe(false);
      expect(data.canCollectPayments).toBe(false);
    });
  });

  // ── Refresh ───────────────────────────────────────────────────────────────

  describe('POST /api/auth/refresh', () => {
    it('returns 400 when no refresh token provided', async () => {
      const app = await buildApp();
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/refresh',
        payload: {},
      });

      expect(res.statusCode).toBe(400);
      expect(res.json().code).toBe('MISSING_REFRESH_TOKEN');
    });

    it('returns 200 with new tokens on successful refresh', async () => {
      mockSupabase.auth.refreshSession.mockResolvedValue({
        data: {
          session: {
            access_token: 'at_refreshed',
            refresh_token: 'rt_refreshed',
            expires_in: 3600,
          },
        },
        error: null,
      });

      const app = await buildApp();
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/refresh',
        payload: { refreshToken: 'rt_old' },
      });

      expect(res.statusCode).toBe(200);
      expect(res.json().data.accessToken).toBe('at_refreshed');
    });

    it('returns 401 on invalid refresh token', async () => {
      mockSupabase.auth.refreshSession.mockResolvedValue({
        data: { session: null },
        error: { message: 'Token expired' },
      });

      const app = await buildApp();
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/refresh',
        headers: {
          cookie: 'dl_refresh_token=expired_token',
        },
      });

      expect(res.statusCode).toBe(401);
      expect(res.json().code).toBe('INVALID_REFRESH_TOKEN');
    });
  });
});
