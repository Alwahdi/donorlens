import { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import { sendSuccess, sendPaginated, sendCreated } from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { requireIdempotencyKey } from '../../infrastructure/http/idempotency.js';
import { communicationService } from './service.js';
import { handleSendGridWebhook } from './webhook.js';
import { createCampaignSchema, updateCampaignSchema, campaignFiltersSchema } from './validation.js';

export async function communicationRoutes(app: FastifyInstance) {
  const BASE = '/api/communications/campaigns';

  // ── SendGrid Webhook (raw body, no auth, no CSRF) ──────────────────────────
  await app.register(async function sendgridWebhookScope(scope) {
    scope.addContentTypeParser('application/json', { parseAs: 'buffer' }, (req, body, done) => {
      (req as any).rawBody = body;
      try {
        done(null, JSON.parse((body as Buffer).toString()));
      } catch (err: any) {
        done(err, undefined);
      }
    });

    scope.post('/api/communications/webhook/sendgrid', handleSendGridWebhook);
  });

  // ── List Campaigns ──────────────────────────────────────────────────────────
  app.get(
    BASE,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.COMMUNICATION_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const filters = campaignFiltersSchema.parse(request.query);
      const result = await communicationService.listCampaigns(organizationId, filters);
      return sendPaginated(reply, result.data, result.pagination);
    }
  );

  // ── Get Single Campaign ─────────────────────────────────────────────────────
  app.get(
    `${BASE}/:id`,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.COMMUNICATION_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const campaign = await communicationService.getCampaign(organizationId, id);
      return sendSuccess(reply, campaign);
    }
  );

  // ── Create Campaign ─────────────────────────────────────────────────────────
  app.post(
    BASE,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.COMMUNICATION_CREATE),
        requireIdempotencyKey(),
        auditLog('email_campaign', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const data = createCampaignSchema.parse(request.body);
      const campaign = await communicationService.createCampaign(organizationId, data, userId);
      reply.header('Location', `${BASE}/${campaign.id}`);
      return sendCreated(reply, campaign);
    }
  );

  // ── Update Campaign ─────────────────────────────────────────────────────────
  app.put(
    `${BASE}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.COMMUNICATION_UPDATE),
        auditLog('email_campaign', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      const data = updateCampaignSchema.parse(request.body);
      const campaign = await communicationService.updateCampaign(organizationId, id, data, userId);
      return sendSuccess(reply, campaign);
    }
  );

  // ── Delete Campaign ─────────────────────────────────────────────────────────
  app.delete(
    `${BASE}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.COMMUNICATION_DELETE),
        auditLog('email_campaign', 'delete'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      await communicationService.deleteCampaign(organizationId, id, userId);
      return reply.code(204).send();
    }
  );

  // ── Send Campaign ───────────────────────────────────────────────────────────
  app.post(
    `${BASE}/:id/send`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.COMMUNICATION_SEND),
        requireIdempotencyKey(),
        auditLog('email_campaign', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      const result = await communicationService.sendCampaign(organizationId, id, userId);
      return sendCreated(reply, result);
    }
  );

  // ── Campaign Stats ──────────────────────────────────────────────────────────
  app.get(
    `${BASE}/:id/stats`,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.COMMUNICATION_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const stats = await communicationService.getCampaignStats(organizationId, id);
      return sendSuccess(reply, stats);
    }
  );

  // ── Contact Communications (email history) ─────────────────────────────────
  app.get(
    '/api/contacts/:id/communications',
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.COMMUNICATION_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const history = await communicationService.getContactCommunications(organizationId, id);
      return sendSuccess(reply, history);
    }
  );
}
