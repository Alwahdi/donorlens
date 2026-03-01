/**
 * Authentication Types
 *
 * Type definitions for the JWT-based authentication middleware.
 *
 * Design notes:
 * - AuthUser is the normalized user identity extracted from any JWT
 *   (Supabase, custom-issued, or service-to-service). Feature code
 *   works with AuthUser, never raw JWT payloads.
 * - JwtPayload is the raw decoded token — a superset of RFC 7519 claims
 *   plus Supabase-specific fields. Kept generic for extensibility.
 * - AuthConfig drives middleware behavior (secret, issuer, public paths).
 *   Created from env vars in main.ts, never hardcoded.
 * - Error classes carry HTTP-appropriate status codes so middleware
 *   can translate them to responses without branching logic.
 */

// =============================================================================
// User Identity
// =============================================================================

/**
 * Authenticated user identity.
 *
 * Normalized from JWT payload — all feature code should depend on this
 * interface, not raw JWT claims.
 *
 * Future: when RBAC is added, extend this with `permissions: string[]`
 * without changing existing consumers.
 */
export interface AuthUser {
  /** User ID (from JWT `sub` claim) */
  readonly id: string;
  /** Email address (from JWT `email` claim) */
  readonly email?: string;
  /** User role (from JWT `role` claim, e.g. 'authenticated', 'admin') */
  readonly role?: string;
  /** Organization ID (from JWT `organization_id` custom claim) */
  readonly organizationId?: string;
  /** Raw token metadata for advanced checks */
  readonly metadata?: Record<string, unknown>;
}

// =============================================================================
// JWT Types
// =============================================================================

/**
 * JWT header (alg + typ).
 */
export interface JwtHeader {
  alg: string;
  typ?: string;
}

/**
 * JWT payload — RFC 7519 registered claims plus Supabase extensions.
 *
 * Supabase tokens include `email`, `role`, `app_metadata`, `user_metadata`.
 * Custom tokens can add `organization_id` or any other claim.
 */
export interface JwtPayload {
  /** Subject — the user ID */
  sub: string;
  /** Issuer */
  iss?: string;
  /** Audience */
  aud?: string | string[];
  /** Expiration time (Unix seconds) */
  exp?: number;
  /** Issued at (Unix seconds) */
  iat?: number;
  /** Not before (Unix seconds) */
  nbf?: number;
  /** JWT ID */
  jti?: string;
  /** Email (Supabase claim) */
  email?: string;
  /** Role (Supabase claim) */
  role?: string;
  /** Organization ID (custom claim) */
  organization_id?: string;
  /** Supabase app metadata */
  app_metadata?: Record<string, unknown>;
  /** Supabase user metadata */
  user_metadata?: Record<string, unknown>;
  /** Allow additional claims */
  [key: string]: unknown;
}

/**
 * Options for token verification.
 */
export interface VerifyOptions {
  /** Expected issuer (validates `iss` claim) */
  issuer?: string;
  /** Expected audience (validates `aud` claim) */
  audience?: string;
  /** Clock tolerance in seconds for expiry checks (default 0) */
  clockTolerance?: number;
}

/**
 * Options for token signing.
 */
export interface SignOptions {
  /** Token lifetime in seconds (default: parsed from JWT_EXPIRES_IN) */
  expiresInSeconds?: number;
  /** JWT issuer (written to `iss` claim) */
  issuer?: string;
  /** JWT audience (written to `aud` claim) */
  audience?: string;
}

// =============================================================================
// Middleware Configuration
// =============================================================================

/**
 * Authentication middleware configuration.
 *
 * Created from environment variables in main.ts:
 *   const authConfig: AuthConfig = {
 *     secret: supabaseConfig.SUPABASE_JWT_SECRET,
 *     issuer: authConfig.JWT_ISSUER,
 *     publicPaths: ['/health', '/health/live', '/health/ready', '/metrics', '/'],
 *   };
 */
export interface AuthConfig {
  /** JWT secret for HS256 verification */
  secret: string;
  /** Expected JWT issuer (skip validation if omitted) */
  issuer?: string;
  /** Expected JWT audience (skip validation if omitted) */
  audience?: string;
  /** Clock tolerance in seconds for expiry checks (default 0) */
  clockTolerance?: number;
  /** URL paths that skip authentication entirely */
  publicPaths?: string[];
}

// =============================================================================
// Error Types
// =============================================================================

/**
 * Authentication failure (401 Unauthorized).
 *
 * Thrown when a token is missing, malformed, expired, or has an invalid signature.
 */
export class AuthenticationError extends Error {
  readonly statusCode = 401;
  readonly code: string;

  constructor(message: string, code: string = 'AUTHENTICATION_REQUIRED') {
    super(message);
    this.name = 'AuthenticationError';
    this.code = code;
  }
}

/**
 * Authorization failure (403 Forbidden).
 *
 * Thrown when a user is authenticated but lacks the required role or permission.
 */
export class AuthorizationError extends Error {
  readonly statusCode = 403;
  readonly code: string;

  constructor(message: string, code: string = 'INSUFFICIENT_PERMISSIONS') {
    super(message);
    this.name = 'AuthorizationError';
    this.code = code;
  }
}
