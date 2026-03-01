/**
 * JWT Verification & Signing
 *
 * Supports both HS256 (HMAC-SHA256) and ES256 (ECDSA) algorithms.
 * ES256 is used by Supabase for access tokens, while HS256 can be
 * used for custom tokens signed with the JWT secret.
 *
 * Security:
 * - Algorithm verified against header
 * - Clock-aware expiry checks with optional tolerance
 * - Validates iss, aud, exp, nbf claims
 * - JWKS keys cached for performance
 */

import jwt from 'jsonwebtoken';
import { createHmac, createPublicKey } from 'crypto';
import { AuthenticationError } from './types.js';
import type { JwtHeader, JwtPayload, VerifyOptions, SignOptions } from './types.js';
import { isTokenBlocked, isUserTokenRevoked } from './blocklist.js';

// =============================================================================
// JWKS Cache for ES256 verification
// =============================================================================

interface JwkKey {
  kty: string;
  kid?: string;
  use?: string;
  alg?: string;
  n?: string;
  e?: string;
  x?: string;
  y?: string;
  crv?: string;
}

interface JwksResponse {
  keys: JwkKey[];
}

let jwksCache: JwksResponse | null = null;
let jwksCacheTime = 0;
const JWKS_CACHE_TTL = 3600000; // 1 hour

async function fetchJwks(): Promise<JwksResponse> {
  const now = Date.now();
  if (jwksCache && now - jwksCacheTime < JWKS_CACHE_TTL) {
    return jwksCache;
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  if (!supabaseUrl) {
    throw new AuthenticationError('SUPABASE_URL not configured', 'CONFIG_ERROR');
  }

  try {
    const response = await fetch(`${supabaseUrl}/auth/v1/.well-known/jwks.json`);
    if (!response.ok) {
      throw new Error(`JWKS fetch failed: ${response.status}`);
    }
    jwksCache = (await response.json()) as JwksResponse;
    jwksCacheTime = now;
    return jwksCache;
  } catch (error) {
    throw new AuthenticationError(
      `Failed to fetch JWKS: ${error instanceof Error ? error.message : 'Unknown error'}`,
      'JWKS_FETCH_ERROR'
    );
  }
}

function jwkToPem(jwk: JwkKey): string {
  // For EC keys (ES256), construct PEM from x and y coordinates
  if (jwk.kty === 'EC' && jwk.x && jwk.y && jwk.crv === 'P-256') {
    const keyObject = {
      kty: jwk.kty,
      crv: jwk.crv,
      x: jwk.x,
      y: jwk.y,
    };

    // Create a JWK-format key and export as PEM
    const publicKey = createPublicKey({ key: keyObject, format: 'jwk' });
    return publicKey.export({ type: 'spki', format: 'pem' }) as string;
  }

  throw new AuthenticationError(`Unsupported key type: ${jwk.kty}`, 'UNSUPPORTED_KEY_TYPE');
}

// =============================================================================
// Token Verification
// =============================================================================

/**
 * Verify a JWT and return the decoded payload.
 * Supports both HS256 (with secret) and ES256 (with Supabase JWKS).
 *
 * @throws {AuthenticationError} on any verification failure
 */
export async function verifyTokenAsync(
  token: string,
  secret: string,
  options?: VerifyOptions
): Promise<JwtPayload> {
  // Decode header to check algorithm
  const decoded = jwt.decode(token, { complete: true });
  if (!decoded || typeof decoded === 'string') {
    throw new AuthenticationError('Malformed token', 'MALFORMED_TOKEN');
  }

  const header = decoded.header;
  const algorithm = header.alg;

  try {
    let verifyKey: string | Buffer;
    let algorithms: jwt.Algorithm[];

    // Track whether to enforce issuer/audience (skip for Supabase ES256 tokens)
    let enforceIssuer = true;
    let enforceAudience = true;

    if (algorithm === 'ES256') {
      // Fetch public key from Supabase JWKS
      const jwks = await fetchJwks();
      // Match by kid from token header, fall back to first ES256 key
      const kid = header.kid;
      let key = kid ? jwks.keys.find((k) => k.kid === kid) : null;
      if (!key) {
        key = jwks.keys.find((k) => k.alg === 'ES256' || k.kty === 'EC');
      }
      if (!key) {
        throw new AuthenticationError('No ES256 key found in JWKS', 'KEY_NOT_FOUND');
      }
      verifyKey = jwkToPem(key);
      algorithms = ['ES256'];
      // Supabase tokens have their own issuer/audience — don't enforce our custom values
      enforceIssuer = false;
      enforceAudience = false;
    } else if (algorithm === 'HS256') {
      verifyKey = secret;
      algorithms = ['HS256'];
    } else {
      throw new AuthenticationError(`Unsupported algorithm: ${algorithm}`, 'UNSUPPORTED_ALGORITHM');
    }

    const payload = jwt.verify(token, verifyKey, {
      algorithms,
      clockTolerance: options?.clockTolerance ?? 30,
      issuer: enforceIssuer ? options?.issuer : undefined,
      audience: enforceAudience ? options?.audience : undefined,
    }) as JwtPayload;

    if (!payload.sub) {
      throw new AuthenticationError('Token missing sub claim', 'MISSING_SUBJECT');
    }

    // Check token blocklist (single-token revocation on logout)
    if (await isTokenBlocked(token)) {
      throw new AuthenticationError('Token has been revoked', 'TOKEN_REVOKED');
    }

    // Check per-user revocation (revoke-all emergency endpoint)
    if (payload.iat && (await isUserTokenRevoked(payload.sub, payload.iat))) {
      throw new AuthenticationError('Token has been revoked', 'TOKEN_REVOKED');
    }

    return payload;
  } catch (error) {
    if (error instanceof AuthenticationError) {
      throw error;
    }
    if (error instanceof jwt.TokenExpiredError) {
      throw new AuthenticationError('Token expired', 'TOKEN_EXPIRED');
    }
    if (error instanceof jwt.NotBeforeError) {
      throw new AuthenticationError('Token not yet valid', 'TOKEN_NOT_YET_VALID');
    }
    if (error instanceof jwt.JsonWebTokenError) {
      throw new AuthenticationError(error.message, 'INVALID_TOKEN');
    }
    throw new AuthenticationError(
      `Token verification failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      'VERIFICATION_ERROR'
    );
  }
}

/**
 * Synchronous token verification (HS256 only).
 * For ES256 tokens, use verifyTokenAsync.
 */
export function verifyToken(token: string, secret: string, options?: VerifyOptions): JwtPayload {
  // Decode header to check algorithm
  const decoded = jwt.decode(token, { complete: true });
  if (!decoded || typeof decoded === 'string') {
    throw new AuthenticationError('Malformed token', 'MALFORMED_TOKEN');
  }

  const algorithm = decoded.header.alg;

  if (algorithm !== 'HS256') {
    throw new AuthenticationError(
      `Synchronous verification only supports HS256. Use verifyTokenAsync for ${algorithm}`,
      'UNSUPPORTED_ALGORITHM'
    );
  }

  try {
    const payload = jwt.verify(token, secret, {
      algorithms: ['HS256'],
      clockTolerance: options?.clockTolerance ?? 30,
      issuer: options?.issuer,
      audience: options?.audience,
    }) as JwtPayload;

    if (!payload.sub) {
      throw new AuthenticationError('Token missing sub claim', 'MISSING_SUBJECT');
    }

    return payload;
  } catch (error) {
    if (error instanceof AuthenticationError) {
      throw error;
    }
    if (error instanceof jwt.TokenExpiredError) {
      throw new AuthenticationError('Token expired', 'TOKEN_EXPIRED');
    }
    if (error instanceof jwt.NotBeforeError) {
      throw new AuthenticationError('Token not yet valid', 'TOKEN_NOT_YET_VALID');
    }
    if (error instanceof jwt.JsonWebTokenError) {
      throw new AuthenticationError(error.message, 'INVALID_TOKEN');
    }
    throw error;
  }
}

// =============================================================================
// Token Signing
// =============================================================================

/**
 * Sign a JWT payload and return the encoded token string.
 */
export function signToken(
  payload: Omit<JwtPayload, 'iat'>,
  secret: string,
  options?: SignOptions
): string {
  const signOptions: jwt.SignOptions = {
    algorithm: 'HS256',
  };

  if (options?.expiresInSeconds !== undefined) {
    signOptions.expiresIn = options.expiresInSeconds;
  }
  if (options?.issuer !== undefined) {
    signOptions.issuer = options.issuer;
  }
  if (options?.audience !== undefined) {
    signOptions.audience = options.audience;
  }

  return jwt.sign(payload, secret, signOptions);
}

// =============================================================================
// Token Extraction
// =============================================================================

/**
 * Extract a bearer token from the Authorization header.
 */
export function extractBearerToken(authHeader: string | undefined): string | null {
  if (!authHeader) return null;

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0]?.toLowerCase() !== 'bearer') {
    return null;
  }

  const token = parts[1];
  if (!token || token.length === 0) return null;

  return token;
}

// =============================================================================
// Duration Parsing
// =============================================================================

/**
 * Parse a human-readable duration string to seconds.
 */
export function parseExpiresIn(value: string): number {
  const match = value.match(/^(\d+)\s*(s|m|h|d|w)$/i);
  if (!match) {
    throw new Error(`Invalid duration format: '${value}'. Use: 30s, 15m, 24h, 7d, 2w`);
  }

  const num = parseInt(match[1]!, 10);
  const unit = match[2]!.toLowerCase();

  const multipliers: Record<string, number> = {
    s: 1,
    m: 60,
    h: 3600,
    d: 86400,
    w: 604800,
  };

  return num * multipliers[unit]!;
}

// =============================================================================
// Payload Mapping
// =============================================================================

/**
 * Map a raw JWT payload to an AuthUser object.
 *
 * Note: Supabase JWT tokens have a top-level `role` that is typically
 * 'authenticated' (the Supabase role). Application-specific roles
 * (admin, owner, staff, member) are stored in `app_metadata.role`.
 */
export function mapPayloadToUser(payload: JwtPayload): import('./types.js').AuthUser {
  // Get application role from app_metadata if top-level role is missing or is Supabase's default
  let role = payload.role;
  if (!role || role === 'authenticated' || role === 'anon') {
    const appMetadata = payload.app_metadata as Record<string, unknown> | undefined;
    if (appMetadata?.role && typeof appMetadata.role === 'string') {
      role = appMetadata.role;
    }
  }

  return {
    id: payload.sub,
    email: payload.email,
    role,
    organizationId: payload.organization_id,
    metadata: payload.user_metadata,
  };
}
