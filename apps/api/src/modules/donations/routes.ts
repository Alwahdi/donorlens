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
      schema: {
        description:
          'Retrieve a paginated list of donations. Supports filtering by contact, campaign, recurring status, payment status, and free-text search.',
        tags: ['Donations'],
        summary: 'List donations',
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
            search: { type: 'string', description: 'Search by donor name' },
            contactId: { type: 'string', format: 'uuid', description: 'Filter by contact' },
            campaignId: { type: 'string', format: 'uuid', description: 'Filter by campaign' },
            isRecurring: {
              type: 'string',
              enum: ['true', 'false'],
              description: 'Filter recurring donations',
            },
            status: { type: 'string', enum: ['completed', 'pending', 'failed', 'refunded'] },
          },
        },
        response: {
          200: {
            description: 'Paginated list of donations',
            type: 'object',
            properties: {
              data: { type: 'array', items: { type: 'object', additionalProperties: true } },
              meta: {
                type: 'object',
                properties: {
                  total: { type: 'integer' },
                  page: { type: 'integer' },
                  limit: { type: 'integer' },
                  totalPages: { type: 'integer' },
                },
              },
            },
          },
        },
      },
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
      schema: {
        description: 'Retrieve a single donation by ID.',
        tags: ['Donations'],
        summary: 'Get donation',
        params: {
          type: 'object',
          properties: { id: { type: 'string', format: 'uuid' } },
          required: ['id'],
        },
        response: {
          200: {
            description: 'Donation details',
            type: 'object',
            properties: { data: { type: 'object', additionalProperties: true } },
          },
          404: {
            description: 'Donation not found',
            type: 'object',
            properties: { error: { type: 'object', additionalProperties: true } },
          },
        },
      },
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
      schema: {
        description:
          'Record a new donation. Requires a verified organization. Idempotency-Key header is mandatory to prevent duplicate records.',
        tags: ['Donations'],
        summary: 'Create donation',
        body: {
          type: 'object',
          required: ['donorName', 'amount', 'date', 'paymentMethod'],
          properties: {
            donorName: { type: 'string', minLength: 1, maxLength: 255 },
            amount: { type: 'number', exclusiveMinimum: 0, maximum: 99999999 },
            date: { type: 'string', format: 'date', description: 'ISO date string' },
            paymentMethod: {
              type: 'string',
              enum: [
                'card',
                'bank',
                'cash',
                'check',
                'zelle',
                'venmo',
                'paypal',
                'ach',
                'stripe_card',
                'stripe_ach',
              ],
            },
            campaign: { type: 'string' },
            notes: { type: 'string' },
            isRecurring: { type: 'boolean' },
            recurringFrequency: { type: 'string', enum: ['monthly', 'quarterly', 'annually'] },
          },
        },
        response: {
          201: {
            description: 'Donation created',
            type: 'object',
            properties: { data: { type: 'object', additionalProperties: true } },
          },
          422: {
            description: 'Validation error',
            type: 'object',
            properties: { error: { type: 'object', additionalProperties: true } },
          },
        },
      },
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
      schema: {
        description: 'Update an existing donation record. All fields are optional.',
        tags: ['Donations'],
        summary: 'Update donation',
        params: {
          type: 'object',
          properties: { id: { type: 'string', format: 'uuid' } },
          required: ['id'],
        },
        response: {
          200: {
            description: 'Updated donation',
            type: 'object',
            properties: { data: { type: 'object', additionalProperties: true } },
          },
          404: {
            description: 'Donation not found',
            type: 'object',
            properties: { error: { type: 'object', additionalProperties: true } },
          },
        },
      },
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
      schema: {
        description: 'Download a PDF tax receipt for a specific donation.',
        tags: ['Donations'],
        summary: 'Download receipt PDF',
        params: {
          type: 'object',
          properties: { id: { type: 'string', format: 'uuid' } },
          required: ['id'],
        },
        produces: ['application/pdf'],
        response: {
          200: { description: 'PDF file', type: 'string', format: 'binary' },
          404: {
            description: 'Donation not found',
            type: 'object',
            properties: { error: { type: 'object', additionalProperties: true } },
          },
        },
      },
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
      schema: {
        description: 'Resend the donation receipt email to the donor.',
        tags: ['Donations'],
        summary: 'Resend receipt email',
        params: {
          type: 'object',
          properties: { id: { type: 'string', format: 'uuid' } },
          required: ['id'],
        },
        response: {
          200: {
            description: 'Receipt email sent',
            type: 'object',
            properties: { data: { type: 'object', additionalProperties: true } },
          },
        },
      },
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
      schema: {
        description: 'Soft-delete a donation record.',
        tags: ['Donations'],
        summary: 'Delete donation',
        params: {
          type: 'object',
          properties: { id: { type: 'string', format: 'uuid' } },
          required: ['id'],
        },
        response: {
          204: { description: 'Donation deleted', type: 'null' },
          404: {
            description: 'Donation not found',
            type: 'object',
            properties: { error: { type: 'object', additionalProperties: true } },
          },
        },
      },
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
