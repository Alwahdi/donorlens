/**
 * Rate Limiting Configuration
 *
 * Protects against brute force attacks and API abuse.
 * All values configurable via environment variables.
 */

import type { FastifyRequest } from 'fastify';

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
  timeWindow: process.env.RATE_LIMIT_GLOBAL_WINDOW ?? '1 minute',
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
  timeWindow: process.env.RATE_LIMIT_AUTH_WINDOW ?? '15 minutes',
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
  timeWindow: process.env.RATE_LIMIT_MFA_WINDOW ?? '15 minutes',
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
  timeWindow: process.env.RATE_LIMIT_RESET_WINDOW ?? '1 hour',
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
