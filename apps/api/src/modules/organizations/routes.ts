import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth, requirePermission } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import {
  sendSuccess,
  sendPaginated,
  sendCreated,
  sendBadRequest,
  sendNotFound,
  sendForbidden,
} from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { requireIdempotencyKey } from '../../infrastructure/http/idempotency.js';
import { organizationService } from './service.js';
import { createOrganizationSchema, updateOrganizationSchema } from './validation.js';
import { pool } from '../../infrastructure/database/client.js';
import { eventBus } from '../../infrastructure/events/bus.js';
import { DomainEvents } from '../../infrastructure/events/domain-events.js';

/**
 * Organization Routes
 *
 * CRUD operations for organizations.
 *
 * Enterprise features:
 * - RBAC with granular permissions
 * - Multi-tenant isolation
 * - Audit logging on all writes
 * - Idempotency for create operations
 * - Rate limiting (global + org-level)
 */
export async function organizationRoutes(app: FastifyInstance) {
  const basePath = '/api/organizations';

  // ===========================================================================
  // List Organizations (with pagination and filters)
  // ===========================================================================
  app.get(
    basePath,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.ORG_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { page = 1, limit = 20, search } = request.query as any;

      const result = await organizationService.listOrganizations(organizationId, {
        page: Number(page),
        limit: Number(limit),
        search,
      });

      return sendPaginated(reply, result.data, result.pagination);
    }
  );

  // ===========================================================================
  // Get Single Organization
  // ===========================================================================
  app.get(
    `${basePath}/:id`,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.ORG_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };

      if (id !== organizationId) {
        return sendForbidden(reply, 'Access denied to this organization');
      }

      const organization = await organizationService.getOrganization(id);
      return sendSuccess(reply, organization);
    }
  );

  // ===========================================================================
  // Create Organization
  // ===========================================================================
  app.post(
    basePath,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ORG_MANAGE_SETTINGS),
        requireIdempotencyKey(),
        auditLog('organization', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const data = createOrganizationSchema.parse(request.body);

      const organization = await organizationService.createOrganization(
        organizationId,
        data,
        userId
      );
      reply.header('Location', `${basePath}/${organization.id}`);
      return sendCreated(reply, organization);
    }
  );

  // ===========================================================================
  // Update Organization
  // ===========================================================================
  app.put(
    `${basePath}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ORG_UPDATE),
        auditLog('organization', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };

      if (id !== organizationId) {
        return sendForbidden(reply, 'Access denied to this organization');
      }

      const data = updateOrganizationSchema.parse(request.body);

      const organization = await organizationService.updateOrganization(id, data, userId);
      return sendSuccess(reply, organization);
    }
  );

  // ===========================================================================
  // Delete Organization (soft delete)
  // ===========================================================================
  app.delete(
    `${basePath}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ORG_DELETE),
        auditLog('organization', 'delete'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };

      if (id !== organizationId) {
        return sendForbidden(reply, 'Access denied to this organization');
      }

      await organizationService.deleteOrganization(id, userId);
      return reply.code(204).send();
    }
  );

  // ===========================================================================
  // Check Slug Availability
  // ===========================================================================
  app.get(
    `${basePath}/check-slug/:slug`,
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { slug } = request.params as { slug: string };

      const available = await organizationService.checkSlugAvailability(slug, organizationId);
      return sendSuccess(reply, { available, slug });
    }
  );

  // ===========================================================================
  // List Organization Members
  // ===========================================================================
  app.get(
    `${basePath}/members`,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.ORG_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;

      const result = await pool.query(
        `SELECT om.id, om.user_id, om.role, om.joined_at,
                u.email, u.first_name, u.last_name
         FROM organization_members om
         JOIN users u ON u.id = om.user_id
         WHERE om.organization_id = $1
         ORDER BY om.joined_at ASC`,
        [organizationId]
      );

      return sendSuccess(reply, result.rows);
    }
  );

  // ===========================================================================
  // Invite Member to Organization
  // ===========================================================================
  const inviteSchema = z.object({
    email: z.string().email(),
    role: z.enum(['admin', 'member', 'viewer']),
  });

  app.post(
    `${basePath}/members/invite`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ORG_MANAGE_MEMBERS),
        auditLog('organization_member', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const data = inviteSchema.parse(request.body);

      // Check if already a member
      const existing = await pool.query(
        `SELECT 1 FROM organization_members om
         JOIN users u ON u.id = om.user_id
         WHERE om.organization_id = $1 AND u.email = $2`,
        [organizationId, data.email]
      );
      if (existing.rows.length > 0) {
        return sendBadRequest(reply, 'User is already a member of this organization');
      }

      // Find or create user
      let userId: string;
      const userResult = await pool.query(`SELECT id FROM users WHERE email = $1`, [data.email]);

      if (userResult.rows.length > 0) {
        userId = userResult.rows[0].id;
      } else {
        const newUser = await pool.query(
          `INSERT INTO users (email, first_name, role) VALUES ($1, $2, 'user') RETURNING id`,
          [data.email, data.email.split('@')[0]]
        );
        userId = newUser.rows[0].id;
      }

      await pool.query(
        `INSERT INTO organization_members (organization_id, user_id, role)
         VALUES ($1, $2, $3)
         ON CONFLICT (organization_id, user_id) DO NOTHING`,
        [organizationId, userId, data.role]
      );

      // Look up inviter name for the email
      const inviter = await pool.query(`SELECT first_name, last_name FROM users WHERE id = $1`, [
        request.tenant!.userId,
      ]);
      const inviterName = inviter.rows[0]
        ? [inviter.rows[0].first_name, inviter.rows[0].last_name].filter(Boolean).join(' ')
        : undefined;

      eventBus
        .publish(DomainEvents.MEMBER_INVITED, {
          organizationId,
          email: data.email,
          role: data.role,
          invitedByName: inviterName,
        })
        .catch((err) => request.log.warn({ err }, 'Event publish failed'));

      return sendCreated(reply, { userId, email: data.email, role: data.role });
    }
  );

  // ===========================================================================
  // Update Member Role
  // ===========================================================================
  const updateRoleSchema = z.object({
    role: z.enum(['admin', 'member', 'viewer']),
  });

  app.put(
    `${basePath}/members/:userId/role`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ORG_MANAGE_MEMBERS),
        auditLog('organization_member', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId: currentUserId } = request.tenant!;
      const { userId: targetUserId } = request.params as { userId: string };
      const data = updateRoleSchema.parse(request.body);

      if (currentUserId === targetUserId) {
        return sendBadRequest(reply, 'Cannot change your own role');
      }

      // Check target isn't owner
      const member = await pool.query(
        `SELECT role FROM organization_members WHERE organization_id = $1 AND user_id = $2`,
        [organizationId, targetUserId]
      );
      if (member.rows.length === 0) {
        return sendNotFound(reply, 'Member not found');
      }
      if (member.rows[0].role === 'owner') {
        return sendForbidden(reply, 'Cannot change the owner role');
      }

      const oldRole = member.rows[0].role;

      await pool.query(
        `UPDATE organization_members SET role = $1 WHERE organization_id = $2 AND user_id = $3`,
        [data.role, organizationId, targetUserId]
      );

      eventBus
        .publish(DomainEvents.MEMBER_ROLE_CHANGED, {
          organizationId,
          userId: targetUserId,
          oldRole,
          newRole: data.role,
        })
        .catch((err) => request.log.warn({ err }, 'Event publish failed'));

      return sendSuccess(reply, { userId: targetUserId, role: data.role });
    }
  );

  // ===========================================================================
  // Remove Member from Organization
  // ===========================================================================
  app.delete(
    `${basePath}/members/:userId`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ORG_MANAGE_MEMBERS),
        auditLog('organization_member', 'delete'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId: currentUserId } = request.tenant!;
      const { userId: targetUserId } = request.params as { userId: string };

      if (currentUserId === targetUserId) {
        return sendBadRequest(reply, 'Cannot remove yourself from the organization');
      }

      const member = await pool.query(
        `SELECT role FROM organization_members WHERE organization_id = $1 AND user_id = $2`,
        [organizationId, targetUserId]
      );
      if (member.rows.length === 0) {
        return sendNotFound(reply, 'Member not found');
      }
      if (member.rows[0].role === 'owner') {
        return sendForbidden(reply, 'Cannot remove the organization owner');
      }

      await pool.query(
        `DELETE FROM organization_members WHERE organization_id = $1 AND user_id = $2`,
        [organizationId, targetUserId]
      );

      eventBus
        .publish(DomainEvents.MEMBER_REMOVED, {
          organizationId,
          userId: targetUserId,
        })
        .catch((err) => request.log.warn({ err }, 'Event publish failed'));

      return reply.code(204).send();
    }
  );
}
