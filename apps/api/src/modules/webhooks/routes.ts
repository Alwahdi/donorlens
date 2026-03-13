import type { FastifyInstance, FastifyRequest } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { requirePermission } from '../../infrastructure/auth/rbac.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import { sendSuccess, sendCreated } from '../../infrastructure/http/response.js';
import { webhookService } from './service.js';
import { createWebhookSchema, updateWebhookSchema } from './validation.js';
import type { WebhookEventType } from './types.js';
import { auditLog } from '../../infrastructure/audit/index.js';

export async function webhookRoutes(server: FastifyInstance) {
  // List all webhook endpoints
  server.get(
    '/api/webhooks',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ORG_MANAGE_SETTINGS),
      ],
    },
    async (request: FastifyRequest, reply) => {
      const endpoints = await webhookService.listByOrg(request.tenant!.organizationId);
      // Mask secrets in response
      const safe = endpoints.map((e: any) => ({ ...e, secret: e.secret.slice(0, 10) + '...' }));
      return sendSuccess(reply, safe);
    }
  );

  // Create webhook endpoint
  server.post(
    '/api/webhooks',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ORG_MANAGE_SETTINGS),
      ],
    },
    async (request: FastifyRequest, reply) => {
      const { url, events, description, enabled } = createWebhookSchema.parse(request.body);
      const orgId = request.tenant!.organizationId;
      const endpoint = await webhookService.create(
        orgId,
        url,
        events as WebhookEventType[],
        description,
        enabled
      );
      await auditLog.log({
        organizationId: orgId,
        userId: request.user!.id,
        action: 'create',
        resourceType: 'webhook_endpoint',
        resourceId: endpoint.id,
        metadata: { url, events },
      });
      return sendCreated(reply, endpoint);
    }
  );

  // Get single webhook endpoint
  server.get(
    '/api/webhooks/:id',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ORG_MANAGE_SETTINGS),
      ],
    },
    async (request: FastifyRequest, reply) => {
      const { id } = request.params as { id: string };
      const endpoint = await webhookService.getById(request.tenant!.organizationId, id);
      return sendSuccess(reply, endpoint);
    }
  );

  // Update webhook endpoint
  server.patch(
    '/api/webhooks/:id',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ORG_MANAGE_SETTINGS),
      ],
    },
    async (request: FastifyRequest, reply) => {
      const { id } = request.params as { id: string };
      const data = updateWebhookSchema.parse(request.body) as Parameters<
        typeof webhookService.update
      >[2];
      const endpoint = await webhookService.update(request.tenant!.organizationId, id, data);
      await auditLog.log({
        organizationId: request.tenant!.organizationId,
        userId: request.user!.id,
        action: 'update',
        resourceType: 'webhook_endpoint',
        resourceId: id,
        metadata: data,
      });
      return sendSuccess(reply, endpoint);
    }
  );

  // Delete webhook endpoint
  server.delete(
    '/api/webhooks/:id',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ORG_MANAGE_SETTINGS),
      ],
    },
    async (request: FastifyRequest, reply) => {
      const { id } = request.params as { id: string };
      await webhookService.delete(request.tenant!.organizationId, id);
      await auditLog.log({
        organizationId: request.tenant!.organizationId,
        userId: request.user!.id,
        action: 'delete',
        resourceType: 'webhook_endpoint',
        resourceId: id,
      });
      return sendSuccess(reply, { deleted: true });
    }
  );

  // List delivery log for an endpoint
  server.get(
    '/api/webhooks/:id/deliveries',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ORG_MANAGE_SETTINGS),
      ],
    },
    async (request: FastifyRequest, reply) => {
      const { id } = request.params as { id: string };
      // Verify endpoint belongs to this org before listing deliveries
      const endpoint = await webhookService.getById(request.tenant!.organizationId, id);
      if (!endpoint) {
        return reply
          .status(404)
          .send({ error: { message: 'Webhook endpoint not found', code: 'NOT_FOUND' } });
      }
      const deliveries = await webhookService.listDeliveries(id);
      return sendSuccess(reply, deliveries);
    }
  );

  // Replay a failed/dead delivery
  server.post(
    '/api/webhooks/:id/deliveries/:deliveryId/retry',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ORG_MANAGE_SETTINGS),
      ],
    },
    async (request: FastifyRequest, reply) => {
      const { id, deliveryId } = request.params as { id: string; deliveryId: string };
      const result = await webhookService.replayDelivery(
        request.tenant!.organizationId,
        id,
        deliveryId
      );
      if (!result) {
        return reply
          .status(404)
          .send({ error: { message: 'Delivery not found or not retryable', code: 'NOT_FOUND' } });
      }
      await auditLog.log({
        organizationId: request.tenant!.organizationId,
        userId: request.user!.id,
        action: 'update',
        resourceType: 'webhook_delivery',
        resourceId: deliveryId,
        metadata: { action: 'replay' },
      });
      return sendSuccess(reply, result);
    }
  );

  // Send a test payload to a webhook endpoint
  server.post(
    '/api/webhooks/:id/test',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ORG_MANAGE_SETTINGS),
      ],
    },
    async (request: FastifyRequest, reply) => {
      const { id } = request.params as { id: string };
      const result = await webhookService.sendTest(request.tenant!.organizationId, id);
      if (!result) {
        return reply
          .status(404)
          .send({ error: { message: 'Webhook endpoint not found', code: 'NOT_FOUND' } });
      }
      return sendSuccess(reply, result);
    }
  );
}
