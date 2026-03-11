import { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import { sendSuccess, sendCreated } from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { bulkOperationService } from './service.js';
import {
  bulkContactUpdateSchema,
  bulkDeleteSchema,
  bulkTagSchema,
  bulkDonationUpdateSchema,
} from './validation.js';
import { NotFoundError } from '../../infrastructure/errors/index.js';

export async function bulkOperationRoutes(app: FastifyInstance) {
  // ===========================================================================
  // Bulk Update Contacts
  // ===========================================================================
  app.post(
    '/api/bulk/contacts/update',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_UPDATE),
        auditLog('contact', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { ids, changes } = bulkContactUpdateSchema.parse(request.body);
      const op = await bulkOperationService.bulkUpdateContacts(
        organizationId,
        userId,
        ids,
        changes
      );
      return sendCreated(reply, op);
    }
  );

  // ===========================================================================
  // Bulk Delete Contacts
  // ===========================================================================
  app.post(
    '/api/bulk/contacts/delete',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_DELETE),
        auditLog('contact', 'delete'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { ids } = bulkDeleteSchema.parse(request.body);
      const op = await bulkOperationService.bulkDeleteContacts(organizationId, userId, ids);
      return sendCreated(reply, op);
    }
  );

  // ===========================================================================
  // Bulk Tag/Untag Contacts
  // ===========================================================================
  app.post(
    '/api/bulk/contacts/tag',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_UPDATE),
        auditLog('contact', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { ids, tags, action } = bulkTagSchema.parse(request.body);
      const op = await bulkOperationService.bulkTagContacts(
        organizationId,
        userId,
        ids,
        tags,
        action
      );
      return sendCreated(reply, op);
    }
  );

  // ===========================================================================
  // Bulk Update Donations
  // ===========================================================================
  app.post(
    '/api/bulk/donations/update',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_UPDATE),
        auditLog('donation', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { ids, changes } = bulkDonationUpdateSchema.parse(request.body);
      const op = await bulkOperationService.bulkUpdateDonations(
        organizationId,
        userId,
        ids,
        changes
      );
      return sendCreated(reply, op);
    }
  );

  // ===========================================================================
  // Bulk Delete Donations
  // ===========================================================================
  app.post(
    '/api/bulk/donations/delete',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_DELETE),
        auditLog('donation', 'delete'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { ids } = bulkDeleteSchema.parse(request.body);
      const op = await bulkOperationService.bulkDeleteDonations(organizationId, userId, ids);
      return sendCreated(reply, op);
    }
  );

  // ===========================================================================
  // List Recent Bulk Operations
  // ===========================================================================
  app.get(
    '/api/bulk/operations',
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.CONTACT_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { limit } = (request.query as { limit?: string }) ?? {};
      const ops = await bulkOperationService.listOperations(
        organizationId,
        limit ? parseInt(limit, 10) : undefined
      );
      return sendSuccess(reply, ops);
    }
  );

  // ===========================================================================
  // Get Bulk Operation Status
  // ===========================================================================
  app.get(
    '/api/bulk/operations/:id',
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.CONTACT_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const op = await bulkOperationService.getOperation(organizationId, id);
      if (!op) {
        throw new NotFoundError('Bulk operation not found', 'BULK_OPERATION_NOT_FOUND');
      }
      return sendSuccess(reply, op);
    }
  );
}
