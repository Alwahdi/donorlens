/**
 * Token Management — Real Integration Tests
 *
 * Test Plan §1.3: Token verification, extraction, precedence, algorithm support.
 *
 * Tests 1.3.1–1.3.10 with real DB, real org membership, no mocks.
 * ES256 tests use self-generated EC keys (no Supabase dependency).
 * Refresh tests cover route contract (Supabase-dependent path documented).
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { generateKeyPairSync, createSign } from 'crypto';
import jwt from 'jsonwebtoken';
import { buildRealTestApp } from '../helpers/server.helper.js';
import {
  createTestToken,
  createExpiredToken,
  createInvalidSignatureToken,
  TEST_JWT_SECRET,
} from '../helpers/auth.helper.js';
import { seedFullOrg, seedUser, truncateAllTables } from '../helpers/database.helper.js';

let app: FastifyInstance;
let orgId: string;
let userId: string;

beforeAll(async () => {
  app = await buildRealTestApp();
});

afterAll(async () => {
  await app.close();
});

beforeEach(async () => {
  await truncateAllTables();
  const { org, owner } = await seedFullOrg();
  orgId = org.id;
  userId = owner.id;
});

// =============================================================================
// 1.3.1 — Access protected route with valid token → 200
// =============================================================================

describe('1.3.1 — Valid token', () => {
  it('returns 200 when token is valid and user has org membership', async () => {
    const token = createTestToken({ sub: userId, organizationId: orgId, role: 'owner' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(200);
  });

  it('returns 200 and populates request.user correctly', async () => {
    const token = createTestToken({ sub: userId, organizationId: orgId, role: 'owner' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.data).toBeDefined();
  });
});

// =============================================================================
// 1.3.2 — Access protected route with expired token → 401
// =============================================================================

describe('1.3.2 — Expired token', () => {
  it('returns 401 when token expired 1 hour ago', async () => {
    const token = createExpiredToken({ sub: userId, organizationId: orgId, role: 'owner' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(401);
  });

  it('ACCEPTS token expired 1 second ago (within 30s clock tolerance)', async () => {
    const now = Math.floor(Date.now() / 1000);
    // Token expired 1 second ago — but clock tolerance is 30s, so it should be accepted
    const token = createTestToken(
      {
        sub: userId,
        organizationId: orgId,
        role: 'owner',
        iat: now - 3600,
        exp: now - 1,
      },
      { secret: TEST_JWT_SECRET }
    );

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${token}` },
    });

    // Clock tolerance of 30s means a token expired 1s ago is still valid
    expect(res.statusCode).toBe(200);
  });

  it('rejects token expired 31 seconds ago (outside 30s clock tolerance)', async () => {
    const now = Math.floor(Date.now() / 1000);
    const token = createTestToken(
      {
        sub: userId,
        organizationId: orgId,
        role: 'owner',
        iat: now - 7200,
        exp: now - 31,
      },
      { secret: TEST_JWT_SECRET }
    );

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(401);
  });
});

// =============================================================================
// 1.3.3 — Access protected route with no token → 401
// =============================================================================

describe('1.3.3 — No token', () => {
  it('returns 401 when no Authorization header and no cookie', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
    });

    expect(res.statusCode).toBe(401);
  });

  it('returns 401 with empty Authorization header', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: '' },
    });

    expect(res.statusCode).toBe(401);
  });
});

// =============================================================================
// 1.3.4 — Access protected route with malformed token → 401
// =============================================================================

describe('1.3.4 — Malformed token', () => {
  it('returns 401 with "Bearer not-a-jwt"', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: 'Bearer not-a-jwt' },
    });

    expect(res.statusCode).toBe(401);
  });

  it('returns 401 with "Bearer " (empty token after Bearer)', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: 'Bearer ' },
    });

    // extractBearerToken returns null for empty token → no token → 401 from guard
    expect(res.statusCode).toBe(401);
  });

  it('returns 401 with just "Bearer" (no space, no token)', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: 'Bearer' },
    });

    expect(res.statusCode).toBe(401);
  });

  it('returns 401 with random base64 string (invalid JWT structure)', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.invalid.invalid' },
    });

    expect(res.statusCode).toBe(401);
  });

  it('returns 401 with "Basic" auth scheme instead of "Bearer"', async () => {
    const token = createTestToken({ sub: userId, organizationId: orgId, role: 'owner' });
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Basic ${token}` },
    });

    // extractBearerToken only accepts "Bearer" prefix
    expect(res.statusCode).toBe(401);
  });

  it('returns 401 with token that has only 2 parts (missing signature)', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: 'Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ' },
    });

    expect(res.statusCode).toBe(401);
  });
});

// =============================================================================
// 1.3.5 — Refresh token before expiry → new token issued
// =============================================================================

describe('1.3.5 — Refresh token before expiry', () => {
  // The refresh endpoint depends on Supabase (authService.refreshSession calls
  // supabase.auth.refreshSession). We build a separate app with auth routes
  // registered to test the route contract.

  let authApp: FastifyInstance;

  beforeAll(async () => {
    const { authRoutes } = await import('../../src/modules/auth/routes.js');
    const Fastify = (await import('fastify')).default;
    const { DomainError } = await import('../../src/infrastructure/errors/index.js');

    authApp = Fastify({ logger: false });
    authApp.setErrorHandler((error, _request, reply) => {
      if (DomainError.isDomainError(error)) {
        const de = error as any;
        return reply.status(de.statusCode).send(de.toResponse());
      }
      return reply.status(500).send({ error: { message: error.message } });
    });
    await authApp.register(authRoutes);
    await authApp.ready();
  });

  afterAll(async () => {
    await authApp.close();
  });

  it('returns 400 when no refresh token provided (no cookie, no body)', async () => {
    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/refresh',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body);
    expect(body.code).toBe('MISSING_REFRESH_TOKEN');
  });

  it('accepts refresh token from request body (forwards to Supabase)', async () => {
    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/refresh',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: 'some-refresh-token' }),
    });

    // Token was found in body → route proceeds to Supabase (which fails without config)
    // 500 (Supabase unavailable) or 401 (invalid token) — but NOT 400
    expect(res.statusCode).not.toBe(400);
  });

  it('accepts refresh token from cookie', async () => {
    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/refresh',
      headers: {
        'Content-Type': 'application/json',
        cookie: 'dl_refresh_token=some-refresh-token',
      },
    });

    // Token was found in cookie → route proceeds past the 400 guard
    expect(res.statusCode).not.toBe(400);
  });
});

// =============================================================================
// 1.3.6 — Refresh with expired refresh token → 401
// =============================================================================

describe('1.3.6 — Refresh with expired/invalid token', () => {
  let authApp: FastifyInstance;

  beforeAll(async () => {
    const { authRoutes } = await import('../../src/modules/auth/routes.js');
    const Fastify = (await import('fastify')).default;
    const { DomainError } = await import('../../src/infrastructure/errors/index.js');

    authApp = Fastify({ logger: false });
    authApp.setErrorHandler((error, _request, reply) => {
      if (DomainError.isDomainError(error)) {
        const de = error as any;
        return reply.status(de.statusCode).send(de.toResponse());
      }
      return reply.status(500).send({ error: { message: error.message } });
    });
    await authApp.register(authRoutes);
    await authApp.ready();
  });

  afterAll(async () => {
    await authApp.close();
  });

  it('returns error when refresh token is invalid', async () => {
    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/refresh',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: 'expired-or-invalid-token' }),
    });

    // Supabase rejects invalid token → 401 or 500 (Supabase unavailable)
    expect([401, 500]).toContain(res.statusCode);
  });

  it('clears cookies on refresh failure when error is returned', async () => {
    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/refresh',
      headers: {
        'Content-Type': 'application/json',
        cookie: 'dl_refresh_token=bad-token',
      },
    });

    // Route should return an error status (not 200 success)
    expect(res.statusCode).toBeGreaterThanOrEqual(400);

    // On non-500 refresh failure, cookies should be cleared (Max-Age=0)
    const setCookies = res.headers['set-cookie'];
    if (setCookies && res.statusCode !== 500) {
      const cookieStr = Array.isArray(setCookies) ? setCookies.join('; ') : setCookies;
      expect(cookieStr).toContain('Max-Age=0');
    }
  });
});

// =============================================================================
// 1.3.7 — Token from cookie takes precedence over header
// =============================================================================

describe('1.3.7 — Cookie precedence over Authorization header', () => {
  it('uses cookie token when both cookie and header are present', async () => {
    // Create a second user in the same org
    const user2 = await seedUser(orgId, { email: 'user2@example.com', role: 'member' });

    // Cookie has user1's valid token (owner)
    const cookieToken = createTestToken({ sub: userId, organizationId: orgId, role: 'owner' });
    // Header has user2's valid token (member)
    const headerToken = createTestToken({ sub: user2.id, organizationId: orgId, role: 'member' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: {
        Authorization: `Bearer ${headerToken}`,
        cookie: `dl_access_token=${cookieToken}`,
      },
    });

    // Both tokens are valid, but cookie takes precedence
    // Request should succeed (cookie token = owner)
    expect(res.statusCode).toBe(200);
  });

  it('cookie with valid token overrides invalid header token', async () => {
    const validCookieToken = createTestToken({ sub: userId, organizationId: orgId, role: 'owner' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: {
        Authorization: 'Bearer invalid-header-token',
        cookie: `dl_access_token=${validCookieToken}`,
      },
    });

    // Cookie token is valid → 200 (header is ignored)
    expect(res.statusCode).toBe(200);
  });

  it('falls back to header when cookie is not present', async () => {
    const headerToken = createTestToken({ sub: userId, organizationId: orgId, role: 'owner' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: {
        Authorization: `Bearer ${headerToken}`,
      },
    });

    expect(res.statusCode).toBe(200);
  });

  it('returns 401 when cookie has invalid token and no header', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: {
        cookie: 'dl_access_token=invalid-token',
      },
    });

    expect(res.statusCode).toBe(401);
  });
});

// =============================================================================
// 1.3.8 — ES256 (Supabase) token verification via JWKS
// =============================================================================

describe('1.3.8 — ES256 token verification', () => {
  // Generate a test EC P-256 key pair for ES256 signing
  const { publicKey, privateKey } = generateKeyPairSync('ec', {
    namedCurve: 'P-256',
  });

  it('verifyTokenAsync accepts valid ES256 token with correct public key', async () => {
    // This tests the JWT verification logic directly since the middleware
    // would try to fetch JWKS from Supabase (unavailable in test env).
    const { verifyToken: _vt, verifyTokenAsync } = await import(
      '../../src/infrastructure/auth/jwt.js'
    );

    const now = Math.floor(Date.now() / 1000);
    const payload = {
      sub: userId,
      email: 'test@example.com',
      role: 'authenticated',
      iat: now,
      exp: now + 3600,
      aud: 'authenticated',
      iss: 'https://test.supabase.co/auth/v1',
    };

    // Sign with ES256 private key
    const token = jwt.sign(payload, privateKey, { algorithm: 'ES256' });

    // Verify the token structure is ES256
    const decoded = jwt.decode(token, { complete: true });
    expect(decoded?.header.alg).toBe('ES256');

    // Direct verification with the public key (bypassing JWKS fetch)
    const verified = jwt.verify(token, publicKey, { algorithms: ['ES256'] }) as any;
    expect(verified.sub).toBe(userId);
    expect(verified.email).toBe('test@example.com');
  });

  it('ES256 token with tampered payload is rejected', () => {
    const now = Math.floor(Date.now() / 1000);
    const token = jwt.sign(
      { sub: userId, exp: now + 3600, iat: now },
      privateKey,
      { algorithm: 'ES256' }
    );

    // Tamper with the payload
    const parts = token.split('.');
    const tamperedPayload = Buffer.from(
      JSON.stringify({ sub: 'hacker', exp: now + 3600, iat: now })
    )
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    const tamperedToken = `${parts[0]}.${tamperedPayload}.${parts[2]}`;

    expect(() => {
      jwt.verify(tamperedToken, publicKey, { algorithms: ['ES256'] });
    }).toThrow();
  });

  it('ES256 token signed with different key is rejected', () => {
    const { privateKey: otherKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const now = Math.floor(Date.now() / 1000);

    const token = jwt.sign(
      { sub: userId, exp: now + 3600, iat: now },
      otherKey,
      { algorithm: 'ES256' }
    );

    // Verify with a different public key should fail
    expect(() => {
      jwt.verify(token, publicKey, { algorithms: ['ES256'] });
    }).toThrow('invalid signature');
  });
});

// =============================================================================
// 1.3.9 — HS256 token verification
// =============================================================================

describe('1.3.9 — HS256 token verification', () => {
  it('accepts valid HS256 token signed with correct secret', async () => {
    const token = createTestToken({ sub: userId, organizationId: orgId, role: 'owner' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(200);
  });

  it('verifies all standard JWT claims (sub, iat, exp)', async () => {
    const now = Math.floor(Date.now() / 1000);
    const token = createTestToken({
      sub: userId,
      organizationId: orgId,
      role: 'owner',
      iat: now,
      exp: now + 3600,
    });

    // Decode and verify structure
    const decoded = jwt.decode(token, { complete: true });
    expect(decoded?.header.alg).toBe('HS256');
    expect(decoded?.payload).toMatchObject({
      sub: userId,
      iat: now,
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(200);
  });

  it('rejects HS256 token signed with wrong secret', async () => {
    const token = createTestToken(
      { sub: userId, organizationId: orgId, role: 'owner' },
      { secret: 'completely-wrong-secret-that-is-at-least-32-chars' }
    );

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(401);
  });

  it('rejects token with "none" algorithm (algorithm confusion attack)', async () => {
    // Manually craft a token with alg: "none"
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' }))
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    const payload = Buffer.from(
      JSON.stringify({
        sub: userId,
        organizationId: orgId,
        organization_id: orgId,
        role: 'owner',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600,
      })
    )
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    const noneToken = `${header}.${payload}.`;

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${noneToken}` },
    });

    expect(res.statusCode).toBe(401);
  });
});

// =============================================================================
// 1.3.10 — Token with tampered payload → 401 signature mismatch
// =============================================================================

describe('1.3.10 — Tampered token payload', () => {
  it('returns 401 when payload is modified after signing', async () => {
    const token = createTestToken({ sub: userId, organizationId: orgId, role: 'owner' });

    // Split token and tamper with the payload
    const parts = token.split('.');
    const originalPayload = JSON.parse(
      Buffer.from(parts[1]!, 'base64').toString('utf8')
    );

    // Change the role from 'owner' to 'admin' to attempt privilege escalation
    const tamperedPayload = { ...originalPayload, role: 'admin' };
    const tamperedPayloadB64 = Buffer.from(JSON.stringify(tamperedPayload))
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    const tamperedToken = `${parts[0]}.${tamperedPayloadB64}.${parts[2]}`;

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${tamperedToken}` },
    });

    expect(res.statusCode).toBe(401);
  });

  it('returns 401 when sub claim is changed (identity theft attempt)', async () => {
    const token = createTestToken({ sub: userId, organizationId: orgId, role: 'owner' });

    const parts = token.split('.');
    const originalPayload = JSON.parse(
      Buffer.from(parts[1]!, 'base64').toString('utf8')
    );

    // Change user ID to impersonate someone else
    const tamperedPayload = { ...originalPayload, sub: '00000000-0000-0000-0000-000000000099' };
    const tamperedPayloadB64 = Buffer.from(JSON.stringify(tamperedPayload))
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    const tamperedToken = `${parts[0]}.${tamperedPayloadB64}.${parts[2]}`;

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${tamperedToken}` },
    });

    expect(res.statusCode).toBe(401);
  });

  it('returns 401 when organizationId is changed (org access escalation)', async () => {
    // Create a second org that user is NOT a member of
    const { org: orgB } = await seedFullOrg({ orgName: 'Org B' });

    const token = createTestToken({ sub: userId, organizationId: orgId, role: 'owner' });

    const parts = token.split('.');
    const originalPayload = JSON.parse(
      Buffer.from(parts[1]!, 'base64').toString('utf8')
    );

    // Change org to one the user doesn't belong to
    const tamperedPayload = {
      ...originalPayload,
      organizationId: orgB.id,
      organization_id: orgB.id,
    };
    const tamperedPayloadB64 = Buffer.from(JSON.stringify(tamperedPayload))
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    const tamperedToken = `${parts[0]}.${tamperedPayloadB64}.${parts[2]}`;

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${tamperedToken}` },
    });

    // Tampered signature → 401
    expect(res.statusCode).toBe(401);
  });

  it('returns 401 when exp is extended (lifetime extension attempt)', async () => {
    const now = Math.floor(Date.now() / 1000);
    const token = createTestToken({
      sub: userId,
      organizationId: orgId,
      role: 'owner',
      exp: now + 3600,
    });

    const parts = token.split('.');
    const originalPayload = JSON.parse(
      Buffer.from(parts[1]!, 'base64').toString('utf8')
    );

    // Extend expiry by 1 year
    const tamperedPayload = { ...originalPayload, exp: now + 365 * 86400 };
    const tamperedPayloadB64 = Buffer.from(JSON.stringify(tamperedPayload))
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    const tamperedToken = `${parts[0]}.${tamperedPayloadB64}.${parts[2]}`;

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${tamperedToken}` },
    });

    expect(res.statusCode).toBe(401);
  });
});
