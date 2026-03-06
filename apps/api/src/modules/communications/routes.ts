import { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import { sendSuccess, sendPaginated, sendCreated } from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { requireIdempotencyKey } from '../../infrastructure/http/idempotency.js';
import { communicationService } from './service.js';
import { templateService } from './template-service.js';
import { handleSendGridWebhook } from './webhook.js';
import {
  createCampaignSchema, updateCampaignSchema, campaignFiltersSchema,
  createTemplateSchema, updateTemplateSchema, templateFiltersSchema,
  saveAsTemplateSchema, sendTestEmailSchema,
  suppressionFiltersSchema, manualSuppressionSchema, bulkUnsuppressionSchema,
  updatePreferenceSchema, preferenceFiltersSchema,
  createVariantSchema, analyticsFiltersSchema, recipientFiltersSchema,
} from './validation.js';
import { suppressionRepository } from './repositories/suppression.repository.js';
import { communicationPrefsRepository } from './repositories/communication-prefs.repository.js';
import { NotFoundError } from '../../infrastructure/errors/index.js';

export async function communicationRoutes(app: FastifyInstance) {
  const BASE = '/api/communications/campaigns';
  const TEMPLATES_BASE = '/api/communications/templates';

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

  // ── Send Test Email ────────────────────────────────────────────────────────
  app.post(
    `${BASE}/:id/test`,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.COMMUNICATION_READ)],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      const { email } = sendTestEmailSchema.parse(request.body);
      const result = await communicationService.sendTestEmail(organizationId, id, email, userId);
      return sendSuccess(reply, result);
    }
  );

  // ── Validate Campaign Content ─────────────────────────────────────────────
  app.post(
    `${BASE}/:id/validate`,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.COMMUNICATION_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const result = await communicationService.validateCampaign(organizationId, id);
      return sendSuccess(reply, result);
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

  // ── Clone Campaign ──────────────────────────────────────────────────────────
  app.post(
    `${BASE}/:id/clone`,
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
      const { id } = request.params as { id: string };
      const cloned = await communicationService.cloneCampaign(organizationId, id, userId);
      reply.header('Location', `${BASE}/${cloned.id}`);
      return sendCreated(reply, cloned);
    }
  );

  // ── Save Campaign as Template ──────────────────────────────────────────────
  app.post(
    `${BASE}/:id/save-as-template`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.COMMUNICATION_CREATE),
        requireIdempotencyKey(),
        auditLog('email_template', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      const data = saveAsTemplateSchema.parse(request.body);
      const template = await communicationService.saveAsTemplate(organizationId, id, data, userId);
      reply.header('Location', `${TEMPLATES_BASE}/${template.id}`);
      return sendCreated(reply, template);
    }
  );

  // ══════════════════════════════════════════════════════════════════════════════
  // A/B Variants
  // ══════════════════════════════════════════════════════════════════════════════

  // ── Create Variant ─────────────────────────────────────────────────────────
  app.post(
    `${BASE}/:id/variants`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.COMMUNICATION_UPDATE),
        auditLog('email_campaign_variant', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      const data = createVariantSchema.parse(request.body);
      const variant = await communicationService.createVariant(organizationId, id, data, userId);
      return sendCreated(reply, variant);
    }
  );

  // ── List Variants ──────────────────────────────────────────────────────────
  app.get(
    `${BASE}/:id/variants`,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.COMMUNICATION_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const variants = await communicationService.getVariants(organizationId, id);
      return sendSuccess(reply, variants);
    }
  );

  // ── Delete Variant ─────────────────────────────────────────────────────────
  app.delete(
    `${BASE}/:id/variants/:variantId`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.COMMUNICATION_UPDATE),
        auditLog('email_campaign_variant', 'delete'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id, variantId } = request.params as { id: string; variantId: string };
      await communicationService.deleteVariant(organizationId, id, variantId, userId);
      return reply.code(204).send();
    }
  );

  // ── Select Winner ──────────────────────────────────────────────────────────
  app.post(
    `${BASE}/:id/variants/:variantId/select-winner`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.COMMUNICATION_UPDATE),
        auditLog('email_campaign_variant', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id, variantId } = request.params as { id: string; variantId: string };
      const winner = await communicationService.selectWinner(organizationId, id, variantId, userId);
      return sendSuccess(reply, winner);
    }
  );

  // ══════════════════════════════════════════════════════════════════════════════
  // Analytics & Recipients
  // ══════════════════════════════════════════════════════════════════════════════

  // ── Aggregate Analytics ───────────────────────────────────────────────────
  app.get(
    '/api/communications/analytics',
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.COMMUNICATION_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { from, to } = analyticsFiltersSchema.parse(request.query);
      const analytics = await communicationService.getAnalytics(organizationId, from, to);
      return sendSuccess(reply, analytics);
    }
  );

  // ── Campaign Recipients ───────────────────────────────────────────────────
  app.get(
    `${BASE}/:id/recipients`,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.COMMUNICATION_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const filters = recipientFiltersSchema.parse(request.query);
      const result = await communicationService.getCampaignRecipients(organizationId, id, filters);
      return sendPaginated(reply, result.data, result.pagination);
    }
  );

  // ══════════════════════════════════════════════════════════════════════════════
  // Email Templates
  // ══════════════════════════════════════════════════════════════════════════════

  // ── List Templates ────────────────────────────────────────────────────────────
  app.get(
    TEMPLATES_BASE,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.COMMUNICATION_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const filters = templateFiltersSchema.parse(request.query);
      const result = await templateService.listTemplates(organizationId, filters);
      return sendPaginated(reply, result.data, result.pagination);
    }
  );

  // ── Get Single Template ───────────────────────────────────────────────────────
  app.get(
    `${TEMPLATES_BASE}/:id`,
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.COMMUNICATION_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const template = await templateService.getTemplate(organizationId, id);
      return sendSuccess(reply, template);
    }
  );

  // ── Create Template ───────────────────────────────────────────────────────────
  app.post(
    TEMPLATES_BASE,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.COMMUNICATION_CREATE),
        requireIdempotencyKey(),
        auditLog('email_template', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const data = createTemplateSchema.parse(request.body);
      const template = await templateService.createTemplate(organizationId, data, userId);
      reply.header('Location', `${TEMPLATES_BASE}/${template.id}`);
      return sendCreated(reply, template);
    }
  );

  // ── Update Template ───────────────────────────────────────────────────────────
  app.put(
    `${TEMPLATES_BASE}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.COMMUNICATION_UPDATE),
        auditLog('email_template', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      const data = updateTemplateSchema.parse(request.body);
      const template = await templateService.updateTemplate(organizationId, id, data, userId);
      return sendSuccess(reply, template);
    }
  );

  // ── Delete Template ───────────────────────────────────────────────────────────
  app.delete(
    `${TEMPLATES_BASE}/:id`,
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.COMMUNICATION_DELETE),
        auditLog('email_template', 'delete'),
      ],
    },
    async (request, reply) => {
      const { organizationId, userId } = request.tenant!;
      const { id } = request.params as { id: string };
      await templateService.deleteTemplate(organizationId, id, userId);
      return reply.code(204).send();
    }
  );

  // ══════════════════════════════════════════════════════════════════════════════
  // Suppression List
  // ══════════════════════════════════════════════════════════════════════════════

  app.get(
    '/api/communications/suppression',
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.COMMUNICATION_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const filters = suppressionFiltersSchema.parse(request.query);
      const result = await suppressionRepository.findPaginated(organizationId, filters);
      return sendPaginated(reply, result.data, result.pagination);
    }
  );

  app.get(
    '/api/communications/suppression/stats',
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.COMMUNICATION_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const stats = await suppressionRepository.countByReason(organizationId);
      return sendSuccess(reply, stats);
    }
  );

  app.post(
    '/api/communications/suppression',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.COMMUNICATION_UPDATE),
        auditLog('email_suppression', 'create'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const data = manualSuppressionSchema.parse(request.body);
      const entry = await suppressionRepository.suppress(organizationId, {
        email: data.email,
        reason: data.reason,
        source: 'manual',
      });
      return sendCreated(reply, entry);
    }
  );

  app.delete(
    '/api/communications/suppression/:email',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.COMMUNICATION_UPDATE),
        auditLog('email_suppression', 'delete'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { email } = request.params as { email: string };
      const removed = await suppressionRepository.unsuppress(organizationId, email);
      if (!removed) throw new NotFoundError('Email not found in suppression list', 'SUPPRESSION_NOT_FOUND');
      return reply.code(204).send();
    }
  );

  app.post(
    '/api/communications/suppression/bulk-unsuppress',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.COMMUNICATION_UPDATE),
        auditLog('email_suppression', 'delete'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { emails } = bulkUnsuppressionSchema.parse(request.body);
      const removed = await suppressionRepository.bulkUnsuppress(organizationId, emails);
      return sendSuccess(reply, { removed });
    }
  );

  // ══════════════════════════════════════════════════════════════════════════════
  // Communication Preferences
  // ══════════════════════════════════════════════════════════════════════════════

  app.get(
    '/api/communications/preferences',
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.COMMUNICATION_READ)],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const filters = preferenceFiltersSchema.parse(request.query);
      const result = await communicationPrefsRepository.findOptedOutPaginated(organizationId, filters);
      return sendPaginated(reply, result.data, result.pagination);
    }
  );

  app.put(
    '/api/communications/preferences/:contactId',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.COMMUNICATION_UPDATE),
        auditLog('communication_preference', 'update'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { contactId } = request.params as { contactId: string };
      const { emailOptedOut } = updatePreferenceSchema.parse(request.body);
      const pref = await communicationPrefsRepository.upsertOptOut(organizationId, contactId, emailOptedOut);
      return sendSuccess(reply, pref);
    }
  );
}
