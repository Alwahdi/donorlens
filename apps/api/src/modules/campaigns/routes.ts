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
      schema: {
        description:
          'Retrieve a paginated list of fundraising campaigns. Supports filtering by status, type, date range, and raised amount.',
        tags: ['Campaigns'],
        summary: 'List campaigns',
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
            search: { type: 'string' },
            status: { type: 'string', enum: ['draft', 'active', 'paused', 'completed'] },
            type: { type: 'string', enum: ['Annual', 'Special', 'Program', 'Capital'] },
            sortBy: {
              type: 'string',
              enum: [
                'name',
                'created_at',
                'raised_amount',
                'goal_amount',
                'donor_count',
                'start_date',
              ],
              default: 'created_at',
            },
            sortOrder: { type: 'string', enum: ['asc', 'desc'], default: 'desc' },
          },
        },
        response: {
          200: {
            description: 'Paginated list of campaigns',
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
      schema: {
        description: 'Change the status of multiple campaigns in a single operation (max 50).',
        tags: ['Campaigns'],
        summary: 'Bulk status change',
        body: {
          type: 'object',
          required: ['campaignIds', 'status'],
          properties: {
            campaignIds: {
              type: 'array',
              items: { type: 'string', format: 'uuid' },
              minItems: 1,
              maxItems: 50,
            },
            status: { type: 'string', enum: ['draft', 'active', 'paused', 'completed'] },
          },
        },
        response: {
          200: {
            description: 'Status change result',
            type: 'object',
            properties: { data: { type: 'object', additionalProperties: true } },
          },
        },
      },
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
      const result = await campaignService.bulkStatusChange(
        organizationId,
        campaignIds,
        status,
        userId
      );
      return sendSuccess(reply, result);
    }
  );

  // List Templates
  app.get(
    `${basePath}/templates`,
    {
      schema: {
        description: 'Retrieve a paginated list of campaign templates.',
        tags: ['Campaigns'],
        summary: 'List campaign templates',
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            limit: { type: 'integer', minimum: 1, maximum: 50, default: 20 },
          },
        },
        response: {
          200: {
            description: 'Paginated list of templates',
            type: 'object',
            properties: {
              data: { type: 'array', items: { type: 'object', additionalProperties: true } },
              meta: { type: 'object', additionalProperties: true },
            },
          },
        },
      },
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
      schema: {
        description:
          'Create a new campaign based on an existing template, with optional field overrides.',
        tags: ['Campaigns'],
        summary: 'Create campaign from template',
        params: {
          type: 'object',
          properties: { templateId: { type: 'string', format: 'uuid' } },
          required: ['templateId'],
        },
        response: {
          201: {
            description: 'Campaign created from template',
            type: 'object',
            properties: { data: { type: 'object', additionalProperties: true } },
          },
          404: {
            description: 'Template not found',
            type: 'object',
            properties: { error: { type: 'object', additionalProperties: true } },
          },
        },
      },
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
      const campaign = await campaignService.createFromTemplate(
        organizationId,
        templateId,
        overrides,
        userId
      );
      reply.header('Location', `${basePath}/${campaign.id}`);
      return sendCreated(reply, campaign);
    }
  );

  // Delete Template
  app.delete(
    `${basePath}/templates/:templateId`,
    {
      schema: {
        description: 'Delete a campaign template.',
        tags: ['Campaigns'],
        summary: 'Delete campaign template',
        params: {
          type: 'object',
          properties: { templateId: { type: 'string', format: 'uuid' } },
          required: ['templateId'],
        },
        response: {
          204: { description: 'Template deleted', type: 'null' },
        },
      },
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
      schema: {
        description:
          'Create a new fundraising campaign. A URL slug is auto-generated from the name if not provided.',
        tags: ['Campaigns'],
        summary: 'Create campaign',
        body: {
          type: 'object',
          required: ['name'],
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 255 },
            slug: { type: 'string', pattern: '^[a-z0-9-]+$', maxLength: 100 },
            description: { type: 'string' },
            type: { type: 'string', enum: ['Annual', 'Special', 'Program', 'Capital'] },
            status: {
              type: 'string',
              enum: ['draft', 'active', 'paused', 'completed'],
              default: 'draft',
            },
            goal_amount: { type: 'number', exclusiveMinimum: 0, maximum: 99999999 },
            start_date: { type: 'string', format: 'date-time' },
            end_date: { type: 'string', format: 'date-time' },
            image_url: { type: 'string', format: 'uri' },
            donation_tiers: {
              type: 'array',
              maxItems: 8,
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  amount: { type: 'number' },
                  description: { type: 'string' },
                },
              },
            },
          },
        },
        response: {
          201: {
            description: 'Campaign created',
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
      schema: {
        description: 'Retrieve a single campaign by ID with full details.',
        tags: ['Campaigns'],
        summary: 'Get campaign',
        params: {
          type: 'object',
          properties: { id: { type: 'string', format: 'uuid' } },
          required: ['id'],
        },
        response: {
          200: {
            description: 'Campaign details',
            type: 'object',
            properties: { data: { type: 'object', additionalProperties: true } },
          },
          404: {
            description: 'Campaign not found',
            type: 'object',
            properties: { error: { type: 'object', additionalProperties: true } },
          },
        },
      },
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
      schema: {
        description: 'Update an existing campaign. All fields are optional.',
        tags: ['Campaigns'],
        summary: 'Update campaign',
        params: {
          type: 'object',
          properties: { id: { type: 'string', format: 'uuid' } },
          required: ['id'],
        },
        response: {
          200: {
            description: 'Updated campaign',
            type: 'object',
            properties: { data: { type: 'object', additionalProperties: true } },
          },
          404: {
            description: 'Campaign not found',
            type: 'object',
            properties: { error: { type: 'object', additionalProperties: true } },
          },
        },
      },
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
      schema: {
        description: 'Create a duplicate of an existing campaign with a new ID.',
        tags: ['Campaigns'],
        summary: 'Clone campaign',
        params: {
          type: 'object',
          properties: { id: { type: 'string', format: 'uuid' } },
          required: ['id'],
        },
        response: {
          201: {
            description: 'Cloned campaign',
            type: 'object',
            properties: { data: { type: 'object', additionalProperties: true } },
          },
          404: {
            description: 'Campaign not found',
            type: 'object',
            properties: { error: { type: 'object', additionalProperties: true } },
          },
        },
      },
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
      schema: {
        description: 'Save an existing campaign as a reusable template.',
        tags: ['Campaigns'],
        summary: 'Save campaign as template',
        params: {
          type: 'object',
          properties: { id: { type: 'string', format: 'uuid' } },
          required: ['id'],
        },
        body: {
          type: 'object',
          required: ['templateName'],
          properties: { templateName: { type: 'string', minLength: 1, maxLength: 255 } },
        },
        response: {
          201: {
            description: 'Template created',
            type: 'object',
            properties: { data: { type: 'object', additionalProperties: true } },
          },
        },
      },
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
      const template = await campaignService.saveAsTemplate(
        organizationId,
        id,
        templateName,
        userId
      );
      return sendCreated(reply, template);
    }
  );

  // Campaign Activity Log
  app.get(
    `${basePath}/:id/activity`,
    {
      schema: {
        description: 'Retrieve the activity log (audit trail) for a campaign.',
        tags: ['Campaigns'],
        summary: 'Get campaign activity log',
        params: {
          type: 'object',
          properties: { id: { type: 'string', format: 'uuid' } },
          required: ['id'],
        },
        querystring: {
          type: 'object',
          properties: {
            limit: { type: 'integer', minimum: 1, maximum: 100, default: 50 },
            offset: { type: 'integer', minimum: 0, default: 0 },
          },
        },
        response: {
          200: {
            description: 'Activity log entries',
            type: 'object',
            properties: {
              data: { type: 'array', items: { type: 'object', additionalProperties: true } },
            },
          },
        },
      },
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
      schema: {
        description: 'Soft-delete a campaign.',
        tags: ['Campaigns'],
        summary: 'Delete campaign',
        params: {
          type: 'object',
          properties: { id: { type: 'string', format: 'uuid' } },
          required: ['id'],
        },
        response: {
          204: { description: 'Campaign deleted', type: 'null' },
          404: {
            description: 'Campaign not found',
            type: 'object',
            properties: { error: { type: 'object', additionalProperties: true } },
          },
        },
      },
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
