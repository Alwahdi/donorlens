import type { FastifyInstance } from 'fastify';
import {
  requireAuth,
  requirePermission,
  requireVerifiedOrg,
} from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import {
  sendSuccess,
  sendCreated,
  sendPaginated,
  calculatePaginationMeta,
} from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { offlinePaymentService } from './service.js';
import {
  manualDonationSchema,
  reviewReportSchema,
  upsertPaymentMethodConfigsSchema,
  offlineSelfReportSchema,
  pendingReportFiltersSchema,
} from './validation.js';

export async function offlinePaymentRoutes(app: FastifyInstance) {
  // ── Staff: Record manual offline donation ────────────────────────────────

  app.post(
    '/api/donations/manual',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requireVerifiedOrg,
        requirePermission(Permission.DONATION_CREATE),
        auditLog('donation', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const data = manualDonationSchema.parse(request.body);
      const donation = await offlinePaymentService.recordManualDonation(
        organizationId,
        data,
        userId
      );
      reply.header('Location', `/api/donations/${donation.id}`);
      return sendCreated(reply, donation);
    }
  );

  // ── Staff: List pending self-reports ────────────────────────────────────

  app.get(
    '/api/donations/pending-review',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const filters = pendingReportFiltersSchema.parse(request.query);
      const { data, total } = await offlinePaymentService.listPendingReports(
        organizationId,
        filters.page,
        filters.limit,
        filters.status
      );
      return sendPaginated(
        reply,
        data,
        calculatePaginationMeta(filters.page, filters.limit, total)
      );
    }
  );

  // ── Staff: Get pending count ────────────────────────────────────────────

  app.get(
    '/api/donations/pending-review/count',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const count = await offlinePaymentService.getPendingCount(organizationId);
      return sendSuccess(reply, { count });
    }
  );

  // ── Staff: Get single report detail ─────────────────────────────────────

  app.get(
    '/api/donations/pending-review/:id',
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
      const report = await offlinePaymentService.getReport(organizationId, id);
      return sendSuccess(reply, report);
    }
  );

  // ── Staff: Review (confirm/reject) report ──────────────────────────────

  app.patch(
    '/api/donations/pending-review/:id/review',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_UPDATE),
        auditLog('offline_report', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      const data = reviewReportSchema.parse(request.body);
      const report = await offlinePaymentService.reviewReport(
        organizationId,
        id,
        data,
        userId
      );
      return sendSuccess(reply, report);
    }
  );

  // ── Org: Get payment method config ──────────────────────────────────────

  app.get(
    '/api/organizations/payment-methods',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ORG_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const methods = await offlinePaymentService.getOrgPaymentMethods(organizationId);
      return sendSuccess(reply, methods);
    }
  );

  // ── Org: Batch upsert payment method config ─────────────────────────────

  app.put(
    '/api/organizations/payment-methods',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ORG_MANAGE_SETTINGS),
        auditLog('payment_methods', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { configs } = upsertPaymentMethodConfigsSchema.parse(request.body);
      const methods = await offlinePaymentService.upsertPaymentMethodConfigs(
        organizationId,
        configs
      );
      return sendSuccess(reply, methods);
    }
  );

  // ── Public: Get enabled payment methods for campaign ────────────────────

  app.get(
    '/public/campaigns/:slug/payment-methods',
    async (request, reply) => {
      const { slug } = request.params as { slug: string };
      const methods = await offlinePaymentService.getPublicPaymentMethods(slug);
      return sendSuccess(reply, methods);
    }
  );

  // ── Public: Donor self-reports offline payment ──────────────────────────

  app.post(
    '/public/campaigns/:slug/offline-report',
    async (request, reply) => {
      const { slug } = request.params as { slug: string };
      const data = offlineSelfReportSchema.parse(request.body);
      const report = await offlinePaymentService.createPublicOfflineReport(slug, data);
      return sendCreated(reply, report);
    }
  );
}
