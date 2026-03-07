import { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import { sendSuccess } from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { brandingService } from './service.js';
import { orgBrandingSchema, brandingOverridesSchema } from './validation.js';

export async function brandingRoutes(app: FastifyInstance) {
  const basePath = '/api/branding';

  app.get(
    basePath,
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const branding = await brandingService.getBranding(organizationId);
      return sendSuccess(reply, branding);
    }
  );

  app.put(
    basePath,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ORG_MANAGE_SETTINGS),
        auditLog('branding', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const data = orgBrandingSchema.parse(request.body);
      const branding = await brandingService.updateBranding(organizationId, data);
      return sendSuccess(reply, branding);
    }
  );

  app.get(
    `${basePath}/campaigns/:campaignId`,
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { campaignId } = request.params as { campaignId: string };
      const overrides = await brandingService.getCampaignOverrides(campaignId);
      return sendSuccess(reply, overrides);
    }
  );

  app.put(
    `${basePath}/campaigns/:campaignId`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CAMPAIGN_UPDATE),
        auditLog('campaign_branding', 'update'),
      ],
    },
    async (request, reply) => {
      const { campaignId } = request.params as { campaignId: string };
      const data = brandingOverridesSchema.parse(request.body);
      await brandingService.updateCampaignOverrides(campaignId, data);
      return sendSuccess(reply, data);
    }
  );

  app.get(
    `${basePath}/events/:eventId`,
    {
      preHandler: [requireAuth, requireTenantContext()],
    },
    async (request, reply) => {
      const { eventId } = request.params as { eventId: string };
      const overrides = await brandingService.getEventOverrides(eventId);
      return sendSuccess(reply, overrides);
    }
  );

  app.put(
    `${basePath}/events/:eventId`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.EVENT_UPDATE),
        auditLog('event_branding', 'update'),
      ],
    },
    async (request, reply) => {
      const { eventId } = request.params as { eventId: string };
      const data = brandingOverridesSchema.parse(request.body);
      await brandingService.updateEventOverrides(eventId, data);
      return sendSuccess(reply, data);
    }
  );
}
