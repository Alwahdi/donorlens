import { FastifyInstance } from 'fastify';
import {
  requireAuth,
  requirePermission,
  requireVerifiedOrg,
} from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import { sendSuccess, sendPaginated, sendCreated } from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { requireIdempotencyKey } from '../../infrastructure/http/idempotency.js';
import { donationService } from './service.js';
import { createDonationSchema, updateDonationSchema } from './validation.js';

/**
 * Donation Routes
 *
 * CRUD operations for donations.
 *
 * Enterprise features:
 * - RBAC with granular permissions
 * - Multi-tenant isolation
 * - Audit logging on all writes
 * - Idempotency for create operations
 * - Rate limiting (global + org-level)
 */
export async function donationRoutes(app: FastifyInstance) {
  const basePath = '/api/donations';

  // ===========================================================================
  // List Donations (with pagination and filters)
  // ===========================================================================
  app.get(
    basePath,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const {
        page = 1,
        limit = 20,
        search,
        contactId,
        campaignId,
        isRecurring,
        status,
      } = request.query as any;

      const result = await donationService.listDonations(organizationId, {
        page: Number(page),
        limit: Number(limit),
        search,
        contactId,
        campaignId,
        isRecurring: isRecurring === 'true' ? true : isRecurring === 'false' ? false : undefined,
        status,
      });

      return sendPaginated(reply, result.data, result.pagination);
    }
  );

  // ===========================================================================
  // Get Single Donation
  // ===========================================================================
  app.get(
    `${basePath}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };

      const donation = await donationService.getDonation(organizationId, id);
      return sendSuccess(reply, donation);
    }
  );

  // ===========================================================================
  // Create Donation — requires verified org (payment collection gate)
  // ===========================================================================
  app.post(
    basePath,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requireVerifiedOrg,
        requirePermission(Permission.DONATION_CREATE),
        requireIdempotencyKey(),
        auditLog('donation', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const data = createDonationSchema.parse(request.body);

      const donation = await donationService.createDonation(organizationId, data, userId);
      reply.header('Location', `${basePath}/${donation.id}`);
      return sendCreated(reply, donation);
    }
  );

  // ===========================================================================
  // Update Donation
  // ===========================================================================
  app.put(
    `${basePath}/:id`,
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
      const { id } = request.params as { id: string };
      const data = updateDonationSchema.parse(request.body);

      const donation = await donationService.updateDonation(organizationId, id, data, userId);
      return sendSuccess(reply, donation);
    }
  );

  // ===========================================================================
  // Download PDF Receipt
  // ===========================================================================
  app.get(
    `${basePath}/:id/receipt.pdf`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };

      const pdfBuffer = await donationService.getReceiptPdf(organizationId, id);

      reply
        .header('Content-Type', 'application/pdf')
        .header('Content-Disposition', `attachment; filename="receipt-${id.slice(0, 8)}.pdf"`)
        .header('Content-Length', pdfBuffer.length);

      return reply.send(pdfBuffer);
    }
  );

  // ===========================================================================
  // Resend Receipt Email
  // ===========================================================================
  app.post(
    `${basePath}/:id/resend-receipt`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_READ),
        auditLog('donation', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };

      const result = await donationService.resendReceipt(organizationId, id);
      return sendSuccess(reply, result);
    }
  );

  // ===========================================================================
  // Delete Donation (soft delete)
  // ===========================================================================
  app.delete(
    `${basePath}/:id`,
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
      const { id } = request.params as { id: string };

      await donationService.deleteDonation(organizationId, id, userId);
      return reply.code(204).send();
    }
  );
}
