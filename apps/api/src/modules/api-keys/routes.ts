import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { requirePermission } from '../../infrastructure/auth/rbac.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import { sendSuccess, sendCreated } from '../../infrastructure/http/response.js';
import { createApiKeySchema } from './validation.js';
import * as service from './service.js';

export async function apiKeyRoutes(app: FastifyInstance) {
  const preHandler = [
    requireAuth,
    requireTenantContext(),
    requirePermission(Permission.API_KEY_READ),
  ];

  app.get('/api/api-keys', { preHandler }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const keys = await service.listApiKeys(organizationId);
    return sendSuccess(reply, keys);
  });

  app.post(
    '/api/api-keys',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.API_KEY_CREATE),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = request.user!.id;
      const input = createApiKeySchema.parse(request.body);
      const result = await service.createApiKey(organizationId, userId, input);
      return sendCreated(reply, result);
    }
  );

  app.delete(
    '/api/api-keys/:id',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.API_KEY_DELETE),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params as { id: string };
      const key = await service.revokeApiKey(id, organizationId);
      return sendSuccess(reply, key);
    }
  );

  app.post(
    '/api/api-keys/:id/rotate',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission([Permission.API_KEY_CREATE, Permission.API_KEY_DELETE], 'all'),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const userId = request.user!.id;
      const { id } = request.params as { id: string };
      const result = await service.rotateApiKey(id, organizationId, userId);
      return sendCreated(reply, result);
    }
  );
}
