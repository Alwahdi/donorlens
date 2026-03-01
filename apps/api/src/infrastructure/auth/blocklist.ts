/**
 * Token Blocklist
 *
 * Redis-backed blocklist for revoked JWT tokens. When a user logs out
 * or an admin triggers emergency revocation, the token (identified by
 * its jti or a hash of the token) is added to a Redis SET with a TTL
 * equal to the token's remaining lifetime.
 *
 * On each request the auth middleware calls `isBlocked()` before
 * accepting the token.
 *
 * When Redis is unavailable the blocklist is a no-op (tokens are not
 * blocked) — this is acceptable because the short JWT lifetime (1h)
 * limits the exposure window.
 */

import { createHash } from 'crypto';
import type Redis from 'ioredis';
import { createServiceLogger } from '../observability/logger.js';

const logger = createServiceLogger('auth:blocklist');

const BLOCKLIST_PREFIX = 'token_block:';
const USER_REVOKE_PREFIX = 'user_revoke:';

let _redis: Redis | null = null;

/**
 * Initialize the blocklist with a Redis client.
 * Call once during application startup when Redis is available.
 */
export function initBlocklist(redis: Redis): void {
  _redis = redis;
  logger.info('Token blocklist initialized with Redis');
}

/**
 * Hash a token to produce a fixed-size key.
 * We store the SHA-256 hash rather than the full JWT to save memory.
 */
function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Add a token to the blocklist.
 *
 * @param token  The raw JWT string
 * @param ttlSeconds  How long to keep the entry (remaining token lifetime)
 */
export async function blockToken(token: string, ttlSeconds: number): Promise<void> {
  if (!_redis) {
    logger.warn('Blocklist: Redis not available — token not blocked');
    return;
  }

  const key = `${BLOCKLIST_PREFIX}${hashToken(token)}`;
  await _redis.set(key, '1', 'EX', Math.max(ttlSeconds, 1));
  logger.debug({ ttl: ttlSeconds }, 'Token blocked');
}

/**
 * Check whether a token has been revoked.
 */
export async function isTokenBlocked(token: string): Promise<boolean> {
  if (!_redis) return false;

  const key = `${BLOCKLIST_PREFIX}${hashToken(token)}`;
  const exists = await _redis.exists(key);
  return exists === 1;
}

/**
 * Revoke all tokens for a user by recording a "revoked-at" timestamp.
 * Any token issued before this timestamp is considered invalid.
 *
 * @param userId  The user whose tokens should be revoked
 * @param maxTokenLifetimeSeconds  The maximum possible token lifetime
 *   (used as TTL so the key auto-expires once all old tokens have expired)
 */
export async function revokeAllUserTokens(
  userId: string,
  maxTokenLifetimeSeconds: number = 3600
): Promise<void> {
  if (!_redis) {
    logger.warn('Blocklist: Redis not available — revoke-all is a no-op');
    return;
  }

  const key = `${USER_REVOKE_PREFIX}${userId}`;
  const now = Math.floor(Date.now() / 1000);
  await _redis.set(key, String(now), 'EX', maxTokenLifetimeSeconds);
  logger.info({ userId }, 'All tokens revoked for user');
}

/**
 * Check whether a user's tokens issued before a certain time are revoked.
 *
 * @param userId  The user ID
 * @param tokenIssuedAt  The `iat` claim from the JWT (epoch seconds)
 * @returns true if the token should be rejected
 */
export async function isUserTokenRevoked(userId: string, tokenIssuedAt: number): Promise<boolean> {
  if (!_redis) return false;

  const key = `${USER_REVOKE_PREFIX}${userId}`;
  const revokedAt = await _redis.get(key);
  if (!revokedAt) return false;

  // Token was issued before the revocation timestamp → blocked
  return tokenIssuedAt <= parseInt(revokedAt, 10);
}
