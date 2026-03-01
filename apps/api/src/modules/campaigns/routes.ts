import { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import { sendSuccess, sendPaginated, sendCreated } from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { requireIdempotencyKey } from '../../infrastructure/http/idempotency.js';
import { campaignService } from './service.js';
import { createCampaignSchema, updateCampaignSchema } from './validation.js';

export async function campaignRoutes(app: FastifyInstance) {
  const basePath = '/api/campaigns';

  // List Campaigns
  app.get(
    basePath,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CAMPAIGN_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { page = 1, limit = 20, search } = request.query as any;

      const result = await campaignService.listCampaigns(organizationId, {
        page: Number(page),
        limit: Number(limit),
        search,
      });

      return sendPaginated(reply, result.data, result.pagination);
    }
  );

  // Get Single Campaign
  app.get(
    `${basePath}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CAMPAIGN_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };

      const campaign = await campaignService.getCampaign(organizationId, id);
      return sendSuccess(reply, campaign);
    }
  );

  // Create Campaign
  app.post(
    basePath,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CAMPAIGN_CREATE),
        requireIdempotencyKey(),
        auditLog('campaign', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const data = createCampaignSchema.parse(request.body);

      const campaign = await campaignService.createCampaign(organizationId, data, userId);
      reply.header('Location', `${basePath}/${campaign.id}`);
      return sendCreated(reply, campaign);
    }
  );

  // Update Campaign
  app.put(
    `${basePath}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CAMPAIGN_UPDATE),
        auditLog('campaign', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      const data = updateCampaignSchema.parse(request.body);

      const campaign = await campaignService.updateCampaign(organizationId, id, data, userId);
      return sendSuccess(reply, campaign);
    }
  );

  // Clone Campaign
  app.post(
    `${basePath}/:id/clone`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CAMPAIGN_CREATE),
        requireIdempotencyKey(),
        auditLog('campaign', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };

      const clone = await campaignService.cloneCampaign(organizationId, id, userId);
      reply.header('Location', `${basePath}/${clone.id}`);
      return sendCreated(reply, clone);
    }
  );

  // Delete Campaign (soft delete)
  app.delete(
    `${basePath}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CAMPAIGN_DELETE),
        auditLog('campaign', 'delete'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };

      await campaignService.deleteCampaign(organizationId, id, userId);
      return reply.code(204).send();
    }
  );
}
