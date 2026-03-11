import type { FastifyInstance, FastifyRequest } from 'fastify';
import { requireTenantContext, requirePermission } from '../../infrastructure/auth/middleware.js';
import { sendOk, sendCreated } from '../../infrastructure/http/responses.js';
import { webhookService } from './service.js';
import { createWebhookSchema, updateWebhookSchema } from './validation.js';
import { auditLog } from '../../infrastructure/audit/index.js';

export async function webhookRoutes(server: FastifyInstance) {
  // List all webhook endpoints
  server.get(
    '/api/webhooks',
    { preHandler: [requireTenantContext(), requirePermission('ORG_MANAGE')] },
    async (request: FastifyRequest, reply) => {
      const endpoints = await webhookService.listByOrg(request.user!.organizationId!);
      // Mask secrets in response
      const safe = endpoints.map((e: any) => ({ ...e, secret: e.secret.slice(0, 10) + '...' }));
      return sendOk(reply, safe);
    }
  );

  // Create webhook endpoint
  server.post(
    '/api/webhooks',
    { preHandler: [requireTenantContext(), requirePermission('ORG_MANAGE')] },
    async (request: FastifyRequest, reply) => {
      const { url, events, description, enabled } = createWebhookSchema.parse(request.body);
      const orgId = request.user!.organizationId!;
      const endpoint = await webhookService.create(orgId, url, events, description, enabled);
      await auditLog(request, 'create', 'webhook_endpoint', endpoint.id, { url, events });
      return sendCreated(reply, endpoint);
    }
  );

  // Get single webhook endpoint
  server.get(
    '/api/webhooks/:id',
    { preHandler: [requireTenantContext(), requirePermission('ORG_MANAGE')] },
    async (request: FastifyRequest, reply) => {
      const { id } = request.params as { id: string };
      const endpoint = await webhookService.getById(request.user!.organizationId!, id);
      return sendOk(reply, endpoint);
    }
  );

  // Update webhook endpoint
  server.patch(
    '/api/webhooks/:id',
    { preHandler: [requireTenantContext(), requirePermission('ORG_MANAGE')] },
    async (request: FastifyRequest, reply) => {
      const { id } = request.params as { id: string };
      const data = updateWebhookSchema.parse(request.body);
      const endpoint = await webhookService.update(request.user!.organizationId!, id, data);
      await auditLog(request, 'update', 'webhook_endpoint', id, data);
      return sendOk(reply, endpoint);
    }
  );

  // Delete webhook endpoint
  server.delete(
    '/api/webhooks/:id',
    { preHandler: [requireTenantContext(), requirePermission('ORG_MANAGE')] },
    async (request: FastifyRequest, reply) => {
      const { id } = request.params as { id: string };
      await webhookService.delete(request.user!.organizationId!, id);
      await auditLog(request, 'delete', 'webhook_endpoint', id, {});
      return sendOk(reply, { deleted: true });
    }
  );

  // List delivery log for an endpoint
  server.get(
    '/api/webhooks/:id/deliveries',
    { preHandler: [requireTenantContext(), requirePermission('ORG_MANAGE')] },
    async (request: FastifyRequest, reply) => {
      const { id } = request.params as { id: string };
      const deliveries = await webhookService.listDeliveries(id);
      return sendOk(reply, deliveries);
    }
  );
}
