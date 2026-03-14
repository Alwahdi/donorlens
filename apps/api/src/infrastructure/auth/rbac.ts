/**
 * Role-Based Access Control (RBAC)
 *
 * Middleware and decorators for permission checks.
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import {
  Permission,
  Role,
  hasPermission,
  hasAnyPermission,
  hasAllPermissions,
} from './permissions.js';
import { ForbiddenError, AuthenticationError } from '../errors/index.js';

// =============================================================================
// Types
// =============================================================================

export interface PermissionCheck {
  permissions: Permission[];
  mode: 'any' | 'all';
}

// =============================================================================
// Permission Middleware
// =============================================================================

/**
 * Require specific permission(s)
 */
/**
 * Map Permission enum values to API key scope strings.
 * API key scopes use 'resource:action' format (e.g. 'contacts:read').
 */
const PERMISSION_TO_SCOPE: Partial<Record<Permission, string>> = {
  [Permission.CONTACT_READ]: 'contacts:read',
  [Permission.CONTACT_CREATE]: 'contacts:write',
  [Permission.CONTACT_UPDATE]: 'contacts:write',
  [Permission.CONTACT_DELETE]: 'contacts:write',
  [Permission.DONATION_READ]: 'donations:read',
  [Permission.DONATION_CREATE]: 'donations:write',
  [Permission.DONATION_UPDATE]: 'donations:write',
  [Permission.DONATION_DELETE]: 'donations:write',
  [Permission.CAMPAIGN_READ]: 'campaigns:read',
  [Permission.CAMPAIGN_CREATE]: 'campaigns:write',
  [Permission.CAMPAIGN_UPDATE]: 'campaigns:write',
  [Permission.CAMPAIGN_DELETE]: 'campaigns:write',
  [Permission.EVENT_READ]: 'events:read',
  [Permission.EVENT_CREATE]: 'events:write',
  [Permission.EVENT_UPDATE]: 'events:write',
  [Permission.EVENT_DELETE]: 'events:write',
  [Permission.EVENT_MANAGE_ATTENDEES]: 'events:write',
  [Permission.ANALYTICS_READ]: 'reports:read',
  [Permission.ANALYTICS_EXPORT]: 'reports:read',
};

export function requirePermission(
  permission: Permission | Permission[],
  mode: 'any' | 'all' = 'any'
) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const { user } = request;

    if (!user) {
      throw new AuthenticationError('Authentication required');
    }

    const permissions = Array.isArray(permission) ? permission : [permission];

    // API key scope enforcement — fail closed: unmapped permissions are denied
    if (user.role === 'api_key') {
      const scopes: string[] = (user as any).metadata?.scopes ?? [];
      const scopeCheck =
        mode === 'all'
          ? permissions.every((p) => {
              const required = PERMISSION_TO_SCOPE[p];
              return required !== undefined && scopes.includes(required);
            })
          : permissions.some((p) => {
              const required = PERMISSION_TO_SCOPE[p];
              return required !== undefined && scopes.includes(required);
            });

      if (!scopeCheck) {
        throw new ForbiddenError(
          `API key missing required scope(s) for: ${permissions.join(', ')}`
        );
      }
      return;
    }

    const userRole = user.role as Role;

    const hasAccess =
      mode === 'all'
        ? hasAllPermissions(userRole, permissions)
        : hasAnyPermission(userRole, permissions);

    if (!hasAccess) {
      throw new ForbiddenError(`Missing required permission(s): ${permissions.join(', ')}`);
    }
  };
}

/**
 * Require specific role
 */
export function requireRole(role: Role | Role[]) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const { user } = request;

    if (!user) {
      throw new AuthenticationError('Authentication required');
    }

    const allowedRoles = Array.isArray(role) ? role : [role];
    const userRole = user.role as Role;

    if (!allowedRoles.includes(userRole)) {
      throw new ForbiddenError(
        `Required role: ${allowedRoles.join(' or ')}, but user has role: ${userRole}`
      );
    }
  };
}

/**
 * Require owner or admin role
 */
export function requireAdmin() {
  return requireRole([Role.OWNER, Role.ADMIN]);
}

/**
 * Require owner role
 */
export function requireOwner() {
  return requireRole(Role.OWNER);
}

// =============================================================================
// Resource Ownership Checks
// =============================================================================

/**
 * Require user to own the resource or be admin
 */
export function requireOwnership(
  getUserIdFromResource: (request: FastifyRequest) => string | Promise<string>
) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const { user } = request;

    if (!user) {
      throw new AuthenticationError('Authentication required');
    }

    const userRole = user.role as Role;

    // Admins and owners can access any resource
    if (userRole === Role.OWNER || userRole === Role.ADMIN) {
      return;
    }

    // Check resource ownership
    const resourceUserId = await getUserIdFromResource(request);

    if (resourceUserId !== user.id) {
      throw new ForbiddenError('You can only access your own resources');
    }
  };
}

/**
 * Require organization membership
 */
export function requireOrganizationMembership() {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const { user } = request;

    if (!user) {
      throw new AuthenticationError('Authentication required');
    }

    if (!user.organizationId) {
      throw new ForbiddenError('No organization membership found');
    }
  };
}

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * Check if user has permission (for use in route handlers)
 */
export function checkPermission(user: { role: string }, permission: Permission): boolean {
  const userRole = user.role as Role;
  return hasPermission(userRole, permission);
}

/**
 * Check if user has any of the permissions
 */
export function checkAnyPermission(user: { role: string }, permissions: Permission[]): boolean {
  const userRole = user.role as Role;
  return hasAnyPermission(userRole, permissions);
}

/**
 * Check if user has all permissions
 */
export function checkAllPermissions(user: { role: string }, permissions: Permission[]): boolean {
  const userRole = user.role as Role;
  return hasAllPermissions(userRole, permissions);
}

/**
 * Assert user has permission (throws if not)
 */
export function assertPermission(user: { role: string }, permission: Permission): void {
  if (!checkPermission(user, permission)) {
    throw new ForbiddenError(`Missing required permission: ${permission}`);
  }
}

/**
 * Assert user has any of the permissions (throws if not)
 */
export function assertAnyPermission(user: { role: string }, permissions: Permission[]): void {
  if (!checkAnyPermission(user, permissions)) {
    throw new ForbiddenError(`Missing required permission(s): ${permissions.join(', ')}`);
  }
}

/**
 * Assert user has all permissions (throws if not)
 */
export function assertAllPermissions(user: { role: string }, permissions: Permission[]): void {
  if (!checkAllPermissions(user, permissions)) {
    throw new ForbiddenError(`Missing required permissions: ${permissions.join(', ')}`);
  }
}
