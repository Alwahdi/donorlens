/**
 * Feature Flag Middleware
 *
 * Protect routes with feature flags.
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import { featureFlags } from './service.js';

/**
 * Require a feature flag to be enabled
 *
 * Usage:
 *   app.get('/api/ai/chat', {
 *     preHandler: [requireAuth(), requireFeatureFlag('ai-assistant')],
 *   }, handler);
 */
export function requireFeatureFlag(flag: string) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const organizationId = (request as any).tenant?.organizationId;
    const userId = (request as any).user?.id;

    const enabled = await featureFlags.isEnabled(flag, organizationId, userId);

    if (!enabled) {
      return reply.code(403).send({
        success: false,
        error: {
          message: 'This feature is not enabled for your organization',
          code: 'FEATURE_DISABLED',
          statusCode: 403,
          details: { flag },
        },
      });
    }
  };
}

/**
 * Optional feature flag check (doesn't block, adds to request)
 *
 * Usage:
 *   app.get('/api/contacts', {
 *     preHandler: [checkFeatureFlag('advanced-analytics')],
 *   }, async (request, reply) => {
 *     const hasAdvanced = request.featureFlags.get('advanced-analytics');
 *     // ...
 *   });
 */
export function checkFeatureFlag(...flags: string[]) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const organizationId = (request as any).tenant?.organizationId;
    const userId = (request as any).user?.id;

    const featureFlagsMap = new Map<string, boolean>();

    for (const flag of flags) {
      const enabled = await featureFlags.isEnabled(flag, organizationId, userId);
      featureFlagsMap.set(flag, enabled);
    }

    (request as any).featureFlags = featureFlagsMap;
  };
}
