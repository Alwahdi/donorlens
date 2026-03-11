/**
 * Enhanced Rate Limiting
 *
 * Per-organization rate limiting for fair usage and cost control.
 */

import type { FastifyRequest } from 'fastify';
import { logger } from '../observability/logger.js';

/**
 * AI-specific rate limiting (more restrictive due to cost)
 * 100 AI requests per hour per org
 */
export const aiRateLimit = {
  max: 100,
  timeWindow: '1 hour',
  keyGenerator: (request: FastifyRequest) => {
    const tenant = (request as any).tenant;
    if (tenant?.organizationId) {
      return `ai:org:${tenant.organizationId}`;
    }
    return `ai:ip:${request.ip}`;
  },
  errorResponseBuilder: (request: FastifyRequest, context: any) => {
    const tenant = (request as any).tenant;
    logger.warn(
      {
        organizationId: tenant?.organizationId,
        ip: request.ip,
        limit: 100,
      },
      'AI rate limit exceeded'
    );

    return {
      success: false,
      error: {
        message: 'AI rate limit exceeded for your organization',
        code: 'AI_RATE_LIMIT_EXCEEDED',
        statusCode: 429,
        retryAfter: context.after,
      },
    };
  },
};

/**
 * Per-user AI rate limiting (prevents a single user from hogging org quota)
 * 30 AI requests per hour per user
 */
export const aiUserRateLimit = {
  max: 30,
  timeWindow: '1 hour',
  keyGenerator: (request: FastifyRequest) => {
    const tenant = (request as any).tenant;
    if (tenant?.userId) {
      return `ai:user:${tenant.userId}`;
    }
    return `ai:ip:${request.ip}`;
  },
  errorResponseBuilder: (_request: FastifyRequest, context: any) => ({
    success: false,
    error: {
      message: 'Personal AI rate limit exceeded. Please wait before sending more requests.',
      code: 'AI_USER_RATE_LIMIT_EXCEEDED',
      statusCode: 429,
      retryAfter: context.after,
    },
  }),
};

/**
 * AI streaming rate limit (SSE endpoints are more expensive)
 * 20 streaming requests per hour per user
 */
export const aiStreamRateLimit = {
  max: 20,
  timeWindow: '1 hour',
  keyGenerator: (request: FastifyRequest) => {
    const tenant = (request as any).tenant;
    if (tenant?.userId) {
      return `ai:stream:${tenant.userId}`;
    }
    return `ai:stream:ip:${request.ip}`;
  },
  errorResponseBuilder: (_request: FastifyRequest, context: any) => ({
    success: false,
    error: {
      message: 'AI streaming rate limit exceeded. Please wait before starting new conversations.',
      code: 'AI_STREAM_RATE_LIMIT_EXCEEDED',
      statusCode: 429,
      retryAfter: context.after,
    },
  }),
};

/**
 * Donation rate limiting (prevent abuse)
 * 50 donations per hour per org
 */
export const donationRateLimit = {
  max: 50,
  timeWindow: '1 hour',
  keyGenerator: (request: FastifyRequest) => {
    const tenant = (request as any).tenant;
    if (tenant?.organizationId) {
      return `donation:org:${tenant.organizationId}`;
    }
    return `donation:ip:${request.ip}`;
  },
  errorResponseBuilder: (request: FastifyRequest, context: any) => ({
    success: false,
    error: {
      message: 'Donation rate limit exceeded',
      code: 'DONATION_RATE_LIMIT_EXCEEDED',
      statusCode: 429,
      retryAfter: context.after,
    },
  }),
};

/**
 * Email rate limiting (prevent spam)
 * 200 emails per hour per org
 */
/**
 * Workflow trigger rate limiting
 * 50 triggers per hour per org
 */
export const workflowTriggerRateLimit = {
  max: 50,
  timeWindow: '1 hour',
  keyGenerator: (request: FastifyRequest) => {
    const tenant = (request as any).tenant;
    if (tenant?.organizationId) {
      return `workflow:trigger:org:${tenant.organizationId}`;
    }
    return `workflow:trigger:ip:${request.ip}`;
  },
  errorResponseBuilder: (_request: FastifyRequest, context: any) => ({
    success: false,
    error: {
      message: 'Workflow trigger rate limit exceeded',
      code: 'WORKFLOW_TRIGGER_RATE_LIMIT_EXCEEDED',
      statusCode: 429,
      retryAfter: context.after,
    },
  }),
};

export const emailRateLimit = {
  max: 200,
  timeWindow: '1 hour',
  keyGenerator: (request: FastifyRequest) => {
    const tenant = (request as any).tenant;
    if (tenant?.organizationId) {
      return `email:org:${tenant.organizationId}`;
    }
    return `email:ip:${request.ip}`;
  },
  errorResponseBuilder: (request: FastifyRequest, context: any) => ({
    success: false,
    error: {
      message: 'Email rate limit exceeded',
      code: 'EMAIL_RATE_LIMIT_EXCEEDED',
      statusCode: 429,
      retryAfter: context.after,
    },
  }),
};
