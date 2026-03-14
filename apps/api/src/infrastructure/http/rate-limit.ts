/**
 * Rate Limiting Configuration
 *
 * Protects against brute force attacks and API abuse.
 * All values configurable via environment variables.
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import type Redis from 'ioredis';

// =============================================================================
// Rate Limit Configurations
// =============================================================================

const env = (key: string, fallback: number) =>
  process.env[key] ? parseInt(process.env[key]!, 10) : fallback;

const isLocalhost = (ip: string) =>
  ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1' || ip.startsWith('127.');

const devAllowList =
  process.env.NODE_ENV !== 'production' ? (req: FastifyRequest) => isLocalhost(req.ip) : undefined;

/**
 * Global rate limit - applies to all endpoints by default
 */
export const globalRateLimitConfig = {
  max: env('RATE_LIMIT_GLOBAL_MAX', 100),
  timeWindow: process.env.RATE_LIMIT_GLOBAL_WINDOW || '1 minute',
  cache: 10000,
  ...(devAllowList && { allowList: devAllowList }),
  keyGenerator: (request: FastifyRequest) => {
    return request.ip;
  },
};

/**
 * Strict rate limit for authentication endpoints
 * Prevents brute force attacks
 */
export const authRateLimitConfig = {
  max: env('RATE_LIMIT_AUTH_MAX', 20),
  timeWindow: process.env.RATE_LIMIT_AUTH_WINDOW || '15 minutes',
  cache: 10000,
  ...(devAllowList && { allowList: devAllowList }),
  keyGenerator: (request: FastifyRequest) => {
    const body = request.body as any;
    const email = body?.email || '';
    return `${request.ip}:${email}`;
  },
  errorResponseBuilder: (request: FastifyRequest, context: any) => {
    return {
      error: {
        message: 'Too many attempts. Please try again later.',
        code: 'RATE_LIMIT_EXCEEDED',
        retryAfter: context.after,
      },
    };
  },
};

/**
 * MFA rate limit
 * Prevents MFA code brute forcing
 */
export const mfaRateLimitConfig = {
  max: env('RATE_LIMIT_MFA_MAX', 10),
  timeWindow: process.env.RATE_LIMIT_MFA_WINDOW || '15 minutes',
  cache: 10000,
  keyGenerator: (request: FastifyRequest) => {
    const userId = request.user?.id;
    return userId ? `user:${userId}` : `ip:${request.ip}`;
  },
  errorResponseBuilder: (request: FastifyRequest, context: any) => {
    return {
      error: {
        message: 'Too many MFA attempts. Please try again later.',
        code: 'MFA_RATE_LIMIT_EXCEEDED',
        retryAfter: context.after,
      },
    };
  },
};

/**
 * Password reset rate limit
 */
export const passwordResetRateLimitConfig = {
  max: env('RATE_LIMIT_RESET_MAX', 3),
  timeWindow: process.env.RATE_LIMIT_RESET_WINDOW || '1 hour',
  cache: 10000,
  keyGenerator: (request: FastifyRequest) => {
    return `reset:${request.ip}`;
  },
  errorResponseBuilder: (request: FastifyRequest, context: any) => {
    return {
      error: {
        message: 'Too many password reset requests. Please try again later.',
        code: 'PASSWORD_RESET_RATE_LIMIT_EXCEEDED',
        retryAfter: context.after,
      },
    };
  },
};

// =============================================================================
// Org-Level Rate Limiter (Redis-backed onRequest hook)
// =============================================================================

const ORG_RL_SKIP_PREFIXES = ['/health', '/metrics', '/api/payments/webhook'];

const orgRlMax = env('RATE_LIMIT_ORG_MAX', 1000);
const orgRlWindowSec = (() => {
  const raw = process.env.RATE_LIMIT_ORG_WINDOW || '1 minute';
  const match = raw.match(/^(\d+)\s*(s|sec|second|seconds|m|min|minute|minutes|h|hour|hours)$/i);
  if (!match) return 60;
  const val = parseInt(match[1], 10);
  const unit = match[2].toLowerCase();
  if (unit.startsWith('h')) return val * 3600;
  if (unit.startsWith('m')) return val * 60;
  return val;
})();

/**
 * Creates an org-level rate limiter that uses Redis INCR/EXPIRE.
 * Falls back to IP-based keying when no organizationId is present.
 * Fails open if Redis is unavailable.
 */
export function createOrgRateLimiter(redis: Redis | null) {
  return async function orgRateLimiter(
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<void> {
    if (ORG_RL_SKIP_PREFIXES.some((p) => request.url.startsWith(p))) return;

    if (devAllowList && devAllowList(request)) return;

    if (!redis) return;

    const orgId = request.organizationId;
    const key = orgId ? `rl:org:${orgId}` : `rl:ip:${request.ip}`;

    try {
      const count = await redis.incr(key);
      if (count === 1) {
        await redis.expire(key, orgRlWindowSec);
      }

      const remaining = Math.max(0, orgRlMax - count);
      reply.header('X-RateLimit-Limit', orgRlMax);
      reply.header('X-RateLimit-Remaining', remaining);

      if (count > orgRlMax) {
        const ttl = await redis.ttl(key);
        reply.header('Retry-After', ttl > 0 ? ttl : orgRlWindowSec);
        return reply.status(429).send({
          error: {
            message: 'Organization rate limit exceeded. Please try again later.',
            code: 'ORG_RATE_LIMIT_EXCEEDED',
            retryAfter: ttl > 0 ? ttl : orgRlWindowSec,
          },
        });
      }
    } catch {
      // Fail open — if Redis is down, don't block requests
    }
  };
}
