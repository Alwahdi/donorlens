import { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { requireVerifiedOrg } from '../../infrastructure/auth/verified-org.middleware.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import { sendSuccess, sendPaginated, sendCreated } from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { recurringDonationService } from './service.js';
import {
  recurringDonationFiltersSchema,
  pauseSubscriptionSchema,
  cancelSubscriptionSchema,
  createRecurringDonationSchema,
  sendSetupEmailSchema,
} from './validation.js';

export async function recurringDonationRoutes(app: FastifyInstance) {
  const basePath = '/api/recurring-donations';

  // Create recurring donation
  app.post(
    basePath,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requireVerifiedOrg,
        requirePermission(Permission.DONATION_CREATE),
        auditLog('recurring_donation', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const data = createRecurringDonationSchema.parse(request.body);
      const result = await recurringDonationService.createSubscription(organizationId, data);
      reply.header('Location', `${basePath}/${result.subscription.id}`);
      return sendCreated(reply, result);
    }
  );

  // Send setup email to donor
  app.post(
    `${basePath}/:id/send-setup-email`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_UPDATE),
        auditLog('recurring_donation', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const { donorEmail, donorName } = sendSetupEmailSchema.parse(request.body);
      const result = await recurringDonationService.sendSetupEmail(
        organizationId,
        id,
        donorEmail,
        donorName
      );
      return sendSuccess(reply, result);
    }
  );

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
      const filters = recurringDonationFiltersSchema.parse(request.query);
      const result = await recurringDonationService.listSubscriptions(organizationId, filters);
      return sendPaginated(reply, result.data, result.pagination);
    }
  );

  app.get(
    `${basePath}/metrics`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const metrics = await recurringDonationService.getMetrics(organizationId);
      return sendSuccess(reply, metrics);
    }
  );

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
      const sub = await recurringDonationService.getSubscription(organizationId, id);
      return sendSuccess(reply, sub);
    }
  );

  app.post(
    `${basePath}/:id/retry`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_UPDATE),
        auditLog('recurring_donation', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const result = await recurringDonationService.retryPayment(organizationId, id);
      return sendSuccess(reply, result);
    }
  );

  app.post(
    `${basePath}/:id/pause`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_UPDATE),
        auditLog('recurring_donation', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const { resumeAt } = pauseSubscriptionSchema.parse(request.body);
      const result = await recurringDonationService.pauseSubscription(organizationId, id, resumeAt);
      return sendSuccess(reply, result);
    }
  );

  app.post(
    `${basePath}/:id/resume`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_UPDATE),
        auditLog('recurring_donation', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const result = await recurringDonationService.resumeSubscription(organizationId, id);
      return sendSuccess(reply, result);
    }
  );

  app.delete(
    `${basePath}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.DONATION_UPDATE),
        auditLog('recurring_donation', 'delete'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const body = request.body ? cancelSubscriptionSchema.parse(request.body) : {};
      await recurringDonationService.cancelSubscription(
        organizationId,
        id,
        (body as any).reason,
        (body as any).immediate
      );
      return reply.code(204).send();
    }
  );

  app.post(
    `${basePath}/:id/portal-link`,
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
      const result = await recurringDonationService.generatePortalLink(organizationId, id);
      return sendSuccess(reply, result);
    }
  );
}
