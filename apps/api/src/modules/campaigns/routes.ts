import { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import { sendSuccess, sendPaginated, sendCreated } from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { requireIdempotencyKey } from '../../infrastructure/http/idempotency.js';
import { campaignService } from './service.js';
import {
  createCampaignSchema,
  updateCampaignSchema,
  campaignFiltersSchema,
  bulkStatusChangeSchema,
  saveAsTemplateSchema,
  templateFiltersSchema,
  activityFiltersSchema,
} from './validation.js';

export async function campaignRoutes(app: FastifyInstance) {
  const basePath = '/api/campaigns';

  // ═══ STATIC PATHS (must be registered before /:id) ═══════════════════════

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
      const filters = campaignFiltersSchema.parse(request.query);
      const result = await campaignService.listCampaigns(organizationId, filters);
      return sendPaginated(reply, result.data, result.pagination);
    }
  );

  // Bulk Status Change
  app.post(
    `${basePath}/bulk/status`,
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
      const { campaignIds, status } = bulkStatusChangeSchema.parse(request.body);
      const result = await campaignService.bulkStatusChange(organizationId, campaignIds, status, userId);
      return sendSuccess(reply, result);
    }
  );

  // List Templates
  app.get(
    `${basePath}/templates`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CAMPAIGN_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const filters = templateFiltersSchema.parse(request.query);
      const result = await campaignService.listTemplates(organizationId, filters);
      return sendPaginated(reply, result.data, result.pagination);
    }
  );

  // Create Campaign from Template
  app.post(
    `${basePath}/templates/:templateId/create`,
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
      const { templateId } = request.params as { templateId: string };
      const overrides = createCampaignSchema.parse(request.body);
      const campaign = await campaignService.createFromTemplate(organizationId, templateId, overrides, userId);
      reply.header('Location', `${basePath}/${campaign.id}`);
      return sendCreated(reply, campaign);
    }
  );

  // Delete Template
  app.delete(
    `${basePath}/templates/:templateId`,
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
      const { templateId } = request.params as { templateId: string };
      await campaignService.deleteTemplate(organizationId, templateId, userId);
      return reply.code(204).send();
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

  // ═══ PARAMETERIZED PATHS ═════════════════════════════════════════════════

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

  // Save Campaign as Template
  app.post(
    `${basePath}/:id/save-as-template`,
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
      const { templateName } = saveAsTemplateSchema.parse(request.body);
      const template = await campaignService.saveAsTemplate(organizationId, id, templateName, userId);
      return sendCreated(reply, template);
    }
  );

  // Campaign Activity Log
  app.get(
    `${basePath}/:id/activity`,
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
      const { limit, offset } = activityFiltersSchema.parse(request.query);
      const logs = await campaignService.getActivityLog(organizationId, id, limit, offset);
      return sendSuccess(reply, logs);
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
