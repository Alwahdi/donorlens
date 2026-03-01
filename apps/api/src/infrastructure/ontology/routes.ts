import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth, requirePermission } from '../auth/index.js';
import { requireTenantContext } from '../tenant/context.js';
import { Permission } from '../auth/permissions.js';
import { sendSuccess, sendPaginated } from '../http/response.js';
import { ontologyService } from './ontology-service.js';

const entityParamsSchema = z.object({
  entityType: z.string().min(1),
  entityId: z.string().uuid(),
});

const relationshipQuerySchema = z.object({
  relationshipType: z.string().optional(),
  activeOnly: z.string().optional().transform((v) => v !== 'false').default('true'),
  direction: z.enum(['source', 'target', 'both']).default('both'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

const leaderboardParamsSchema = z.object({
  signalName: z.string().min(1),
});

const leaderboardQuerySchema = z.object({
  entityType: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export async function ontologyRoutes(app: FastifyInstance) {
  const basePath = '/api/ontology';
  const preHandler = [requireAuth, requireTenantContext(), requirePermission(Permission.ANALYTICS_READ)];

  // GET /api/ontology/entities/:entityType/:entityId/relationships
  app.get(`${basePath}/entities/:entityType/:entityId/relationships`, { preHandler }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { entityType, entityId } = entityParamsSchema.parse(request.params);
    const filter = relationshipQuerySchema.parse(request.query);
    const data = await ontologyService.getEntityRelationships(organizationId, entityType, entityId, filter as any);
    return sendSuccess(reply, data);
  });

  // GET /api/ontology/entities/:entityType/:entityId/signals
  app.get(`${basePath}/entities/:entityType/:entityId/signals`, { preHandler }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { entityType, entityId } = entityParamsSchema.parse(request.params);
    const data = await ontologyService.getEntitySignals(organizationId, entityType, entityId);
    return sendSuccess(reply, data);
  });

  // GET /api/ontology/entities/:entityType/:entityId/profile
  app.get(`${basePath}/entities/:entityType/:entityId/profile`, { preHandler }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { entityType, entityId } = entityParamsSchema.parse(request.params);
    const data = await ontologyService.getEntityProfile(organizationId, entityType, entityId);
    return sendSuccess(reply, data);
  });

  // GET /api/ontology/signals/:signalName/leaderboard
  app.get(`${basePath}/signals/:signalName/leaderboard`, { preHandler }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { signalName } = leaderboardParamsSchema.parse(request.params);
    const filter = leaderboardQuerySchema.parse(request.query);
    const result = await ontologyService.getSignalLeaderboard(organizationId, signalName as any, filter as any);
    return sendPaginated(reply, result.data, result.meta);
  });
}
