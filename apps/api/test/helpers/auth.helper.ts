/**
 * Auth Test Helpers
 *
 * Utilities for authentication in tests.
 */

import { createHmac } from 'crypto';

// =============================================================================
// Constants
// =============================================================================

export const TEST_JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-at-least-32-chars-long';
export const TEST_JWT_REFRESH_SECRET =
  process.env.JWT_REFRESH_SECRET || 'test-refresh-secret-at-least-32-chars-long';
export const TEST_JWT_ISSUER = 'dl-v2-test';

// =============================================================================
// Types
// =============================================================================

export interface JwtPayload {
  sub: string;
  email?: string;
  organizationId?: string;
  organization_id?: string;
  role?: string;
  iat?: number;
  exp?: number;
  nbf?: number;
  iss?: string;
}

export interface TestUser {
  id: string;
  email: string;
  organizationId: string;
  role: string;
}

// =============================================================================
// Token Creation
// =============================================================================

/**
 * Create a valid signed JWT for testing
 */
export function createTestToken(
  payload?: Partial<JwtPayload>,
  options?: { secret?: string; expiresInSeconds?: number }
): string {
  const { secret = TEST_JWT_SECRET, expiresInSeconds = 3600 } = options ?? {};

  const now = Math.floor(Date.now() / 1000);
  const fullPayload: JwtPayload = {
    sub: 'test-user-id',
    email: 'test@example.com',
    organizationId: 'test-org-id',
    role: 'owner',
    iat: now,
    exp: now + expiresInSeconds,
    iss: TEST_JWT_ISSUER,
    ...payload,
  };

  // Ensure organization_id (snake_case) is in the JWT for mapPayloadToUser
  if (fullPayload.organizationId && !fullPayload.organization_id) {
    fullPayload.organization_id = fullPayload.organizationId;
  }

  // Build JWT manually (header.payload.signature)
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadStr = base64UrlEncode(JSON.stringify(fullPayload));
  const signature = createHmac('sha256', secret).update(`${header}.${payloadStr}`).digest();
  const sig = base64UrlEncode(signature);

  return `${header}.${payloadStr}.${sig}`;
}

/**
 * Create an expired token for testing expiration handling
 */
export function createExpiredToken(
  payload?: Partial<JwtPayload>,
  secret: string = TEST_JWT_SECRET
): string {
  const now = Math.floor(Date.now() / 1000);
  return createTestToken(
    {
      iat: now - 7200, // 2 hours ago
      exp: now - 3600, // 1 hour ago
      ...payload,
    },
    { secret }
  );
}

/**
 * Create a token that isn't valid yet (future nbf)
 */
export function createNotYetValidToken(
  payload?: Partial<JwtPayload>,
  secret: string = TEST_JWT_SECRET
): string {
  const now = Math.floor(Date.now() / 1000);
  return createTestToken(
    {
      nbf: now + 3600, // Not valid for 1 hour
      ...payload,
    },
    { secret }
  );
}

/**
 * Create a token with an invalid signature
 */
export function createInvalidSignatureToken(payload?: Partial<JwtPayload>): string {
  // Create token with wrong secret
  return createTestToken(payload, { secret: 'wrong-secret-wrong-secret-wrong-s' });
}

// =============================================================================
// User Creation
// =============================================================================

/**
 * Create a test user with optional overrides
 */
export function createTestUser(overrides?: Partial<TestUser>): TestUser {
  return {
    id: 'test-user-id',
    email: 'test@example.com',
    organizationId: 'test-org-id',
    role: 'owner',
    ...overrides,
  };
}

// =============================================================================
// Base64URL Encoding
// =============================================================================

function base64UrlEncode(data: string | Buffer): string {
  const base64 =
    typeof data === 'string' ? Buffer.from(data).toString('base64') : data.toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// =============================================================================
// HTTP Helpers
// =============================================================================

/**
 * Build authorization headers
 */
export function buildAuthHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
  };
}
