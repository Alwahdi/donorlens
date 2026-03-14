/**
 * Audit Logging Middleware
 *
 * Automatically log write operations.
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import { auditLog as auditService } from './service.js';
import type { AuditAction } from './service.js';

/**
 * Auto-audit middleware
 *
 * Automatically logs write operations based on HTTP method.
 *
 * Usage:
 *   app.addHook('onResponse', autoAudit());
 */
export function autoAudit() {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    // Skip client errors that aren't security-relevant (validation, not found)
    // but log auth failures (401, 403) for forensics
    if (reply.statusCode >= 400 && reply.statusCode !== 401 && reply.statusCode !== 403) {
      return;
    }

    const method = request.method;
    const url = request.url;

    // Skip read operations
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
      return;
    }

    // Determine action
    let action: AuditAction | null = null;
    if (method === 'POST') action = 'create';
    if (method === 'PUT' || method === 'PATCH') action = 'update';
    if (method === 'DELETE') action = 'delete';

    if (!action) {
      return;
    }

    // Extract resource info from URL
    const resourceInfo = extractResourceInfo(url);
    if (!resourceInfo) {
      return; // Not a resource endpoint
    }

    const tenant = (request as any).tenant;
    const user = (request as any).user;

    if (!tenant?.organizationId) {
      return; // No organization context
    }

    // Log audit entry
    await auditService.logFromRequest(request, {
      organizationId: tenant.organizationId,
      userId: user?.id,
      action,
      resourceType: resourceInfo.type,
      resourceId: resourceInfo.id,
    });
  };
}

/**
 * Extract resource type and ID from URL
 *
 * Examples:
 *   /api/contacts -> { type: 'contact', id: undefined }
 *   /api/contacts/123 -> { type: 'contact', id: '123' }
 *   /api/donations/456 -> { type: 'donation', id: '456' }
 */
function extractResourceInfo(url: string): { type: string; id?: string } | null {
  const match = url.match(/^\/api\/([^/]+)(?:\/([^/?]+))?/);
  if (!match) {
    return null;
  }

  const [, resource, id] = match;

  // Convert plural to singular
  const type = resource.endsWith('s') ? resource.slice(0, -1) : resource;

  return { type, id };
}

/**
 * Audit log as Fastify preHandler
 *
 * Usage:
 *   preHandler: [requireAuth, auditLog('contact', 'create')]
 */
export function auditLog(resourceType: string, action: AuditAction) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    // Store audit info in request for post-processing
    (request as any).auditInfo = { resourceType, action };
  };
}

/**
 * Audit decorator for service methods
 *
 * Usage:
 *   @audit('contact', 'create')
 *   async createContact(orgId, data, userId) { ... }
 */
export function audit(resourceType: string, action: AuditAction) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      const result = await originalMethod.apply(this, args);

      // Extract IDs from result or args
      const resourceId = result?.id || args[1]?.id;
      const organizationId = args[0]; // First arg is usually orgId
      const userId = args[args.length - 1]; // Last arg is usually userId

      // Log audit entry
      await auditService.log({
        organizationId,
        userId,
        action,
        resourceType,
        resourceId,
        changes: action === 'update' ? { before: args[1], after: result } : undefined,
      });

      return result;
    };

    return descriptor;
  };
}
