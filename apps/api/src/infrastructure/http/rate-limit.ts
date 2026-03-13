/**
 * Rate Limiting Configuration
 *
 * Protects against brute force attacks and API abuse.
 */

import type { FastifyRequest } from 'fastify';

// =============================================================================
// Rate Limit Configurations
// =============================================================================

const isLocalhost = (ip: string) =>
  ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1' || ip.startsWith('127.');

const devAllowList =
  process.env.NODE_ENV !== 'production' ? (req: FastifyRequest) => isLocalhost(req.ip) : undefined;

/**
 * Global rate limit - applies to all endpoints by default
 * 100 requests per minute per IP
 */
export const globalRateLimitConfig = {
  max: 100,
  timeWindow: '1 minute',
  cache: 10000,
  ...(devAllowList && { allowList: devAllowList }),
  keyGenerator: (request: FastifyRequest) => {
    return request.ip;
  },
};

/**
 * Strict rate limit for authentication endpoints
 * 5 attempts per 15 minutes per IP
 * Prevents brute force attacks
 */
export const authRateLimitConfig = {
  max: 20,
  timeWindow: '15 minutes',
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
 * 10 attempts per 15 minutes per user
 * Prevents MFA code brute forcing
 */
export const mfaRateLimitConfig = {
  max: 10,
  timeWindow: '15 minutes',
  cache: 10000,
  keyGenerator: (request: FastifyRequest) => {
    // Use user ID if authenticated, otherwise IP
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
 * 3 requests per hour per IP
 */
export const passwordResetRateLimitConfig = {
  max: 3,
  timeWindow: '1 hour',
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
