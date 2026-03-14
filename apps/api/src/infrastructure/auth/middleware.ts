/**
 * Authentication Middleware
 *
 * Fastify integration for JWT-based authentication. Registered as a
 * route registrar on the HTTP server — adds an onRequest hook that
 * extracts and verifies bearer tokens, then populates the request context.
 *
 * Token sources (in order of precedence):
 * 1. httpOnly cookie (dl_access_token) - preferred, secure against XSS
 * 2. Authorization header (Bearer token) - for backwards compatibility and API clients
 */

import { verifyTokenAsync, extractBearerToken, mapPayloadToUser } from './jwt.js';
import { AuthenticationError } from './types.js';
import type { AuthConfig, AuthUser } from './types.js';
import type { FastifyRequest, FastifyReply } from 'fastify';
import type { Pool } from 'pg';
import type Redis from 'ioredis';
import { logger } from '../observability/index.js';

// Cookie name for access token
const ACCESS_TOKEN_COOKIE = 'dl_access_token';

// =============================================================================
// Organization Ownership Validation
// =============================================================================

const ORG_MEMBERSHIP_PREFIX = 'org_membership:';
const ORG_MEMBERSHIP_TTL = 300; // 5 minutes

let _orgRedis: Redis | null = null;
let _orgDbPool: Pool | null = null;

/**
 * Initialize org membership validation with Redis cache and DB pool.
 * Called once during application startup.
 */
export function initOrgValidation(redis: Redis | null, dbPool: Pool): void {
  _orgRedis = redis;
  _orgDbPool = dbPool;
  logger.info('Organization membership validation initialized');
}

/**
 * Verify that a user belongs to the specified organization.
 * Results are cached in Redis for 5 minutes.
 */
async function verifyOrgMembership(
  userId: string,
  orgId: string
): Promise<{ isMember: false } | { isMember: true; role: string }> {
  if (!_orgDbPool) return { isMember: false }; // Not initialized — fail closed for security

  // Check Redis cache
  if (_orgRedis) {
    const cacheKey = `${ORG_MEMBERSHIP_PREFIX}${userId}:${orgId}`;
    const cached = await _orgRedis.get(cacheKey);
    if (cached === '0') return { isMember: false };
    if (cached && cached !== '1') {
      // Cached role value (e.g. "owner", "admin", "member")
      return { isMember: true, role: cached };
    }
  }

  // Query the database — also fetch role
  const result = await _orgDbPool.query(
    'SELECT role FROM organization_members WHERE user_id = $1 AND organization_id = $2 LIMIT 1',
    [userId, orgId]
  );

  if (result.rows.length === 0) {
    if (_orgRedis) {
      const cacheKey = `${ORG_MEMBERSHIP_PREFIX}${userId}:${orgId}`;
      await _orgRedis.set(cacheKey, '0', 'EX', ORG_MEMBERSHIP_TTL);
    }
    return { isMember: false };
  }

  const role = (result.rows[0] as { role: string }).role;

  // Cache the role (acts as both membership proof and role lookup)
  if (_orgRedis) {
    const cacheKey = `${ORG_MEMBERSHIP_PREFIX}${userId}:${orgId}`;
    await _orgRedis.set(cacheKey, role, 'EX', ORG_MEMBERSHIP_TTL);
  }

  return { isMember: true, role };
}

/**
 * Get a user's primary organization from the database.
 * Returns the first organization the user is a member of, or null if none found.
 */
async function getPrimaryOrganization(userId: string): Promise<string | null> {
  if (!_orgDbPool) return null;

  // Check Redis cache first
  const cacheKey = `primary_org:${userId}`;
  if (_orgRedis) {
    const cached = await _orgRedis.get(cacheKey);
    if (cached) return cached === 'null' ? null : cached;
  }

  // Query the database for the user's primary organization
  const result = await _orgDbPool.query(
    `SELECT organization_id FROM organization_members
     WHERE user_id = $1
     ORDER BY joined_at ASC
     LIMIT 1`,
    [userId]
  );

  const orgId =
    result.rows.length > 0 ? (result.rows[0] as { organization_id: string }).organization_id : null;

  // Cache the result
  if (_orgRedis) {
    await _orgRedis.set(cacheKey, orgId ?? 'null', 'EX', ORG_MEMBERSHIP_TTL);
  }

  return orgId;
}

/**
 * Extract access token from cookies
 */
function extractTokenFromCookie(cookieHeader: string | undefined): string | null {
  if (!cookieHeader) return null;

  const cookies = cookieHeader.split(';');
  for (const cookie of cookies) {
    const [name, value] = cookie.trim().split('=');
    if (name === ACCESS_TOKEN_COOKIE && value) {
      return value;
    }
  }
  return null;
}

// =============================================================================
// Auth Middleware (RouteRegistrar)
// =============================================================================

/**
 * Create the authentication middleware as a Fastify route registrar.
 *
 * This adds an `onRequest` hook to the Fastify instance that:
 * 1. Skips public paths (health, metrics, root)
 * 2. Extracts the bearer token from the Authorization header
 * 3. Verifies the JWT signature and claims
 * 4. Maps the payload to an AuthUser and stores it in the request context
 *
 * If no token is present, the request continues unauthenticated.
 * If a token is present but invalid, it is rejected with 401.
 *
 * Route-level guards (requireAuth, optionalAuth) enforce whether
 * authentication is mandatory for a given endpoint.
 */
export function createAuthMiddleware(
  config: AuthConfig
): (request: FastifyRequest, reply: FastifyReply) => Promise<void> {
  const publicPaths = config.publicPaths ?? [];
  const publicPathSet = new Set(publicPaths);

  // Separate explicit prefix patterns (ending with /*) from exact-match paths
  const prefixPatterns: string[] = [];
  for (const p of publicPaths) {
    if (p.endsWith('/*')) {
      prefixPatterns.push(p.slice(0, -1)); // '/public/*' → '/public/'
    }
  }

  const isPublicPath = (urlPath: string): boolean => {
    if (publicPathSet.has(urlPath)) return true;
    for (const prefix of prefixPatterns) {
      if (urlPath.startsWith(prefix)) return true;
    }
    return false;
  };

  return async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    // Skip public paths
    const urlPath = request.url.split('?')[0]!;
    if (isPublicPath(urlPath)) {
      return;
    }

    // Check for API key auth first (Bearer dlk_...)
    const headerToken = extractBearerToken(request.headers.authorization);
    if (headerToken && headerToken.startsWith('dlk_')) {
      try {
        const { verifyApiKey } = await import('../../modules/api-keys/service.js');
        const result = await verifyApiKey(headerToken);
        if (result) {
          request.user = {
            id: `apikey:${result.keyId}`,
            role: 'api_key',
            organizationId: result.organizationId,
            metadata: { scopes: result.scopes, keyId: result.keyId },
          };
          request.organizationId = result.organizationId;
          return;
        }
      } catch (err) {
        logger.warn({ err }, 'API key verification threw an exception');
      }
      return reply.status(401).send({
        error: 'Unauthorized',
        message: 'Invalid or expired API key',
        statusCode: 401,
      });
    }

    // Extract token from cookie first (preferred), then fall back to Authorization header
    // Cookie takes precedence as it's more secure (httpOnly, not accessible to JS)
    const cookieToken = extractTokenFromCookie(request.headers.cookie);
    const token = cookieToken || headerToken;

    if (!token) {
      // No token — request continues unauthenticated.
      // Route guards enforce authentication requirements.
      return;
    }

    // Verify token (supports both HS256 and ES256)
    try {
      const payload = await verifyTokenAsync(token, config.secret, {
        issuer: config.issuer,
        audience: config.audience,
        clockTolerance: config.clockTolerance,
      });

      const user = mapPayloadToUser(payload);

      // Resolve organization context:
      // 1. JWT org_id claim (highest priority)
      // 2. X-Organization-Id header (user's selected org — membership validated below)
      // 3. Primary organization from database (fallback)
      let effectiveUser = user;
      if (!user.organizationId) {
        const headerOrgId = request.headers['x-organization-id'] as string | undefined;
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (headerOrgId && uuidRegex.test(headerOrgId)) {
          effectiveUser = { ...user, organizationId: headerOrgId };
        } else {
          const primaryOrgId = await getPrimaryOrganization(user.id);
          if (primaryOrgId) {
            effectiveUser = { ...user, organizationId: primaryOrgId };
          }
        }
      }

      // Validate that the user belongs to the target organization
      if (effectiveUser.organizationId && _orgDbPool) {
        const membership = await verifyOrgMembership(
          effectiveUser.id,
          effectiveUser.organizationId
        );
        if (!membership.isMember) {
          logger.warn(
            { userId: effectiveUser.id, orgId: effectiveUser.organizationId },
            'Organization access denied'
          );

          // Return the reply to properly short-circuit Fastify's request lifecycle
          return reply.status(403).send({
            error: {
              message: 'You do not have access to this organization',
              code: 'ORGANIZATION_ACCESS_DENIED',
            },
          });
        }

        // Apply the org membership role if JWT doesn't have a meaningful role
        if (
          !effectiveUser.role ||
          effectiveUser.role === 'authenticated' ||
          effectiveUser.role === 'anon'
        ) {
          effectiveUser = { ...effectiveUser, role: membership.role };
        }
      }

      // CRITICAL: Set request.user for route handlers
      request.user = effectiveUser;

      logger.debug({ userId: effectiveUser.id, role: effectiveUser.role }, 'User authenticated');
    } catch (error) {
      // Invalid token — reject the request
      logger.warn({ err: error }, 'JWT verification failed');

      // Return the reply to properly short-circuit Fastify's request lifecycle
      return reply.status(401).send({
        error: 'Unauthorized',
        message: 'Authentication failed',
        statusCode: 401,
      });
    }
  };
}

// =============================================================================
// User Accessors
// =============================================================================

/**
 * Get the authenticated user from the current request context.
 *
 * Returns undefined if the request is unauthenticated (no token provided).
 * Use this when authentication is optional.
 */
export function getAuthUser(request?: FastifyRequest): AuthUser | undefined {
  // If request is provided, get user from it
  if (request) {
    return request.user as AuthUser | undefined;
  }
  // Otherwise, try to get from async local storage (if implemented)
  return undefined;
}

/**
 * Get the authenticated user or throw 401.
 *
 * Use this in code paths that require authentication.
 * Prefer the `requireAuth` guard for route-level enforcement.
 *
 * @throws {AuthenticationError} if not authenticated
 */
export function requireAuthUser(request?: FastifyRequest): AuthUser {
  const user = getAuthUser(request);
  if (!user) {
    throw new AuthenticationError('Authentication required', 'AUTHENTICATION_REQUIRED');
  }
  return user;
}

// =============================================================================
// Organization Context Guards
// =============================================================================

/**
 * Require organization context on the authenticated user.
 *
 * Reads `organizationId` from the authenticated user's JWT claims
 * and attaches it to `request.organizationId`.
 *
 * Use as a preHandler AFTER requireAuth:
 *   app.get('/route', {
 *     preHandler: [requireAuth, requireOrganizationContext],
 *   }, handler);
 */
export async function requireOrganizationContext(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const user = getAuthUser(request);
  if (!user?.organizationId) {
    reply.status(403).send({
      error: {
        message: 'Organization context required. Select or create an organization first.',
        code: 'ORGANIZATION_REQUIRED',
      },
    });
    return;
  }

  // Attach to request for route handlers
  request.organizationId = user.organizationId;
}

/**
 * Get organization ID from request (set by requireOrganizationContext).
 *
 * Helper for route handlers:
 *   const orgId = getRequestOrganizationId(request);
 */
export function getRequestOrganizationId(request: FastifyRequest): string {
  const orgId = request.organizationId;
  if (!orgId) {
    throw new Error(
      'Organization context not set — ensure requireOrganizationContext runs before this handler'
    );
  }
  return orgId;
}
