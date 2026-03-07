import { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import { sendSuccess, sendPaginated, sendCreated } from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { requireIdempotencyKey } from '../../infrastructure/http/idempotency.js';
import { matchingGiftService } from './service.js';
import { matchRequestFiltersSchema, createMatchRequestSchema, updateMatchStatusSchema, recordMatchReceivedSchema, createCompanySchema, updateCompanySchema } from './validation.js';

export async function matchingGiftRoutes(app: FastifyInstance) {
  const basePath = '/api/matching-gifts';

  app.get(basePath, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.DONATION_READ)],
  }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const filters = matchRequestFiltersSchema.parse(request.query);
    const result = await matchingGiftService.listRequests(organizationId, filters);
    return sendPaginated(reply, result.data, result.pagination);
  });

  app.get(`${basePath}/stats`, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.DONATION_READ)],
  }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const stats = await matchingGiftService.getStats(organizationId);
    return sendSuccess(reply, stats);
  });

  app.get(`${basePath}/:id`, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.DONATION_READ)],
  }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { id } = request.params as { id: string };
    const req = await matchingGiftService.getRequest(organizationId, id);
    return sendSuccess(reply, req);
  });

  app.post(basePath, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.DONATION_CREATE), requireIdempotencyKey(), auditLog('matching_gift', 'create')],
  }, async (request, reply) => {
    const { organizationId, userId } = request.tenant!;
    const data = createMatchRequestSchema.parse(request.body);
    const result = await matchingGiftService.createMatchRequest(organizationId, data, userId);
    return sendCreated(reply, result);
  });

  app.patch(`${basePath}/:id/status`, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.DONATION_UPDATE), auditLog('matching_gift', 'update')],
  }, async (request, reply) => {
    const { organizationId, userId } = request.tenant!;
    const { id } = request.params as { id: string };
    const data = updateMatchStatusSchema.parse(request.body);
    const result = await matchingGiftService.updateMatchRequestStatus(organizationId, id, data, userId);
    return sendSuccess(reply, result);
  });

  app.post(`${basePath}/:id/record-received`, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.DONATION_CREATE), requireIdempotencyKey(), auditLog('matching_gift', 'update')],
  }, async (request, reply) => {
    const { organizationId, userId } = request.tenant!;
    const { id } = request.params as { id: string };
    const data = recordMatchReceivedSchema.parse(request.body);
    const result = await matchingGiftService.recordMatchReceived(organizationId, id, data, userId);
    return sendSuccess(reply, result);
  });

  // Admin company management routes
  app.get(`${basePath}/companies`, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.DONATION_READ)],
  }, async (request, reply) => {
    const { page = 1, limit = 50 } = request.query as any;
    const result = await matchingGiftService.adminListCompanies(Number(page), Number(limit));
    return sendPaginated(reply, result.data, result.pagination);
  });

  app.post(`${basePath}/companies`, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.ORG_MANAGE_SETTINGS), auditLog('matching_gift_company', 'create')],
  }, async (request, reply) => {
    const data = createCompanySchema.parse(request.body);
    const company = await matchingGiftService.adminCreateCompany(data);
    return sendCreated(reply, company);
  });

  app.put(`${basePath}/companies/:id`, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.ORG_MANAGE_SETTINGS), auditLog('matching_gift_company', 'update')],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const data = updateCompanySchema.parse(request.body);
    const company = await matchingGiftService.adminUpdateCompany(id, data);
    return sendSuccess(reply, company);
  });
}
