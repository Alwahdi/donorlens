/**
 * Route-Level Authentication Guards
 *
 * Fastify preHandler hooks that enforce authentication and authorization
 * requirements on individual routes or route groups.
 *
 * Guards run AFTER the auth middleware (onRequest) has verified the token
 * and populated the request context. They check the auth state and return
 * 401/403 if requirements are not met.
 *
 * Usage on individual routes:
 *   app.get('/api/v1/profile', { preHandler: [requireAuth] }, handler);
 *
 * Usage on route groups (Fastify encapsulation):
 *   app.register(async (scope) => {
 *     scope.addHook('preHandler', requireAuth);
 *     scope.get('/profile', profileHandler);
 *     scope.put('/profile', updateProfileHandler);
 *   }, { prefix: '/api/v1' });
 *
 * Usage with roles:
 *   app.delete('/api/v1/users/:id', {
 *     preHandler: [requireAuth, requireRole('admin')],
 *   }, deleteUserHandler);
 *
 * Future tRPC integration:
 *   // Guards translate directly to tRPC middleware:
 *   const protectedProcedure = t.procedure.use(({ ctx, next }) => {
 *     if (!ctx.user) throw new TRPCError({ code: 'UNAUTHORIZED' });
 *     return next({ ctx: { ...ctx, user: ctx.user } });
 *   });
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import { getAuthUser, requireOrganizationContext } from './middleware.js';

// =============================================================================
// Guards
// =============================================================================

/**
 * Require authentication — returns 401 if no authenticated user.
 *
 * Use as a Fastify preHandler:
 *   app.get('/protected', { preHandler: [requireAuth] }, handler);
 *
 * IMPORTANT: Returns the reply object after sending to properly short-circuit
 * Fastify's request lifecycle and prevent "headers already sent" errors.
 */
export async function requireAuth(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<FastifyReply | void> {
  const user = getAuthUser(request);
  if (!user) {
    return reply.status(401).send({
      error: 'Unauthorized',
      message: 'Authentication required',
      statusCode: 401,
    });
  }
}

/**
 * Optional authentication — no-op, documents intent.
 *
 * Use to explicitly mark routes that support but don't require auth:
 *   app.get('/public-feed', { preHandler: [optionalAuth] }, handler);
 */
export async function optionalAuth(_request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  // No-op: auth middleware already populated the user if a token was present.
  // This guard exists for documentation and readability.
}

// NOTE: requireRole is exported from rbac.ts for RBAC functionality
// This guards file focuses on basic auth checks

// =============================================================================
// Composite Guards
// =============================================================================

/**
 * Require authentication AND organization context.
 *
 * This is the most commonly used guard - it combines requireAuth and
 * requireOrganizationContext into a single array for convenience.
 *
 * Use this for any route that requires both authentication and organization context:
 *   app.get('/api/contacts', { preHandler: requireOrgAuth() }, handler);
 *
 * Returns an array of preHandlers that can be spread into the preHandler array.
 *
 * Before (error-prone, requires both guards):
 *   preHandler: [requireAuth, requireOrganizationContext]
 *
 * After (simplified):
 *   preHandler: requireOrgAuth()
 *
 * With additional guards (e.g., role check):
 *   preHandler: [...requireOrgAuth(), requireRole('admin')]
 */
export function requireOrgAuth() {
  return [requireAuth, requireOrganizationContext];
}
