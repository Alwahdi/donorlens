/**
 * Fastify type augmentation
 * Adds custom properties to Fastify request/reply types
 */

import 'fastify';
import type { AuthUser } from '../infrastructure/auth/types.js';
import type { TenantContext } from '../infrastructure/tenant/context.js';

declare module 'fastify' {
  interface FastifyRequest {
    /**
     * Authenticated user (set by auth middleware)
     */
    user?: AuthUser;

    /**
     * Organization ID (set by requireOrganizationContext)
     * @deprecated Use request.tenant instead
     */
    organizationId?: string;

    /**
     * Tenant context (organization, user, role)
     * Set by requireTenantContext() or validateOrganizationAccess()
     */
    tenant?: TenantContext;
  }
}
