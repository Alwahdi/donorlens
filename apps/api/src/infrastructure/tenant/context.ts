/**
 * Tenant Context Middleware
 *
 * Manages multi-tenant organization context for requests.
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import { AuthenticationError, ForbiddenError } from '../errors/index.js';
import { cache } from '../cache/redis.js';
import { pool } from '../database/client.js';

// =============================================================================
// Types
// =============================================================================

export interface OrganizationMembership {
  userId: string;
  organizationId: string;
  role: string;
  joinedAt: Date;
}

export interface TenantContext {
  organizationId: string;
  userId: string;
  role: string;
}

// =============================================================================
// Tenant Middleware
// =============================================================================

/**
 * Require organization context
 *
 * Validates that the user belongs to the organization specified
 * in the request (either from JWT or route params).
 */
export function requireTenantContext() {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const { user } = request;

    if (!user) {
      throw new AuthenticationError('Authentication required');
    }

    // Get organization ID from user's JWT
    const organizationId = user.organizationId;

    if (!organizationId) {
      throw new ForbiddenError('No organization context found');
    }

    // Verify organization membership
    const membership = await getOrganizationMembership(user.id, organizationId);

    if (!membership) {
      throw new ForbiddenError('Not a member of this organization');
    }

    // Attach tenant context to request
    request.tenant = {
      organizationId: membership.organizationId,
      userId: membership.userId,
      role: membership.role,
    };

    // Set PostgreSQL session variable for Row-Level Security
    // set_config 3rd param `true` = transaction-local (cleared when transaction ends).
    // Prevents leaking org context to subsequent requests sharing the same pooled connection.
    await pool.query(`SELECT set_config('app.current_organization_id', $1, true)`, [
      membership.organizationId,
    ]);

    // Safety net: reset the session variable when the request completes
    reply.raw.on('finish', () => {
      pool.query(`SELECT set_config('app.current_organization_id', '', false)`).catch(() => {});
    });
  };
}

/**
 * Validate organization access from route params
 *
 * Use this when organization ID is in the URL path.
 */
export function validateOrganizationAccess() {
  return async (
    request: FastifyRequest<{ Params: { organizationId?: string } }>,
    reply: FastifyReply
  ) => {
    const { user } = request;
    const { organizationId } = request.params;

    if (!user) {
      throw new AuthenticationError('Authentication required');
    }

    if (!organizationId) {
      throw new ForbiddenError('Organization ID required');
    }

    // Check if user belongs to the requested organization
    const membership = await getOrganizationMembership(user.id, organizationId);

    if (!membership) {
      throw new ForbiddenError('Not a member of this organization');
    }

    // Attach tenant context
    request.tenant = {
      organizationId: membership.organizationId,
      userId: membership.userId,
      role: membership.role,
    };
  };
}

// =============================================================================
// Organization Membership
// =============================================================================

/**
 * Get organization membership for a user
 *
 * Cached for 5 minutes to reduce database queries.
 */
async function getOrganizationMembership(
  userId: string,
  organizationId: string
): Promise<OrganizationMembership | null> {
  const cacheKey = `org_membership:${userId}:${organizationId}`;

  // Try cache first
  const cached = await cache.get<OrganizationMembership>(cacheKey);
  if (cached) {
    return cached;
  }

  // Query database
  const result = await pool.query<{
    user_id: string;
    organization_id: string;
    role: string;
    created_at: Date;
  }>(
    `SELECT user_id, organization_id, role, created_at
     FROM organization_members
     WHERE user_id = $1 AND organization_id = $2`,
    [userId, organizationId]
  );

  if (result.rows.length === 0) {
    return null;
  }

  const row = result.rows[0];
  const membership: OrganizationMembership = {
    userId: row.user_id,
    organizationId: row.organization_id,
    role: row.role,
    joinedAt: row.created_at,
  };

  // Cache for 5 minutes
  await cache.set(cacheKey, membership, 300);

  return membership;
}

/**
 * Invalidate organization membership cache
 */
export async function invalidateOrganizationMembershipCache(
  userId: string,
  organizationId: string
): Promise<void> {
  const cacheKey = `org_membership:${userId}:${organizationId}`;
  await cache.del(cacheKey);
}

/**
 * Get all organizations for a user
 */
export async function getUserOrganizations(userId: string): Promise<OrganizationMembership[]> {
  const result = await pool.query<{
    user_id: string;
    organization_id: string;
    role: string;
    created_at: Date;
  }>(
    `SELECT user_id, organization_id, role, created_at
     FROM organization_members
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [userId]
  );

  return result.rows.map((row) => ({
    userId: row.user_id,
    organizationId: row.organization_id,
    role: row.role,
    joinedAt: row.created_at,
  }));
}

// =============================================================================
// Tenant Isolation Helpers
// =============================================================================

/**
 * Add organization filter to query
 *
 * Ensures all queries are scoped to the current organization.
 */
export function addTenantFilter(
  request: FastifyRequest,
  columnName: string = 'organization_id'
): { column: string; value: string } {
  if (!request.tenant) {
    throw new ForbiddenError('No tenant context found');
  }

  return {
    column: columnName,
    value: request.tenant.organizationId,
  };
}

/**
 * Validate resource belongs to tenant.
 * Table/column pairs are whitelisted to prevent SQL injection.
 */
const ALLOWED_TENANT_TABLES: Record<string, string> = {
  contacts: 'organization_id',
  donations: 'organization_id',
  events: 'organization_id',
  campaigns: 'organization_id',
  payment_records: 'organization_id',
  saved_payment_methods: 'organization_id',
  tasks: 'organization_id',
  segments: 'organization_id',
  import_jobs: 'organization_id',
  workflows: 'organization_id',
  support_tickets: 'organization_id',
  dashboard_layouts: 'organization_id',
};

export async function validateResourceTenant(
  request: FastifyRequest,
  table: string,
  resourceId: string,
  organizationIdColumn: string = 'organization_id'
): Promise<void> {
  if (!request.tenant) {
    throw new ForbiddenError('No tenant context found');
  }

  const allowedColumn = ALLOWED_TENANT_TABLES[table];
  if (!allowedColumn || allowedColumn !== organizationIdColumn) {
    throw new ForbiddenError('Invalid resource type for tenant validation');
  }

  const result = await pool.query(`SELECT ${allowedColumn} FROM ${table} WHERE id = $1`, [
    resourceId,
  ]);

  if (result.rows.length === 0) {
    throw new ForbiddenError('Resource not found');
  }

  const resourceOrgId = result.rows[0][allowedColumn];

  if (resourceOrgId !== request.tenant.organizationId) {
    throw new ForbiddenError('Resource does not belong to your organization');
  }
}
