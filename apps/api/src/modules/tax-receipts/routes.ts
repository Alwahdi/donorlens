import { FastifyInstance } from 'fastify';
import { requireAuth, requirePermission } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import { sendSuccess, sendPaginated, sendCreated } from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { taxReceiptService } from './service.js';
import { updateReceiptSettingsSchema, receiptLogFiltersSchema, batchGenerateSchema } from './validation.js';

export async function taxReceiptRoutes(app: FastifyInstance) {
  const basePath = '/api/tax-receipts';

  app.get(`${basePath}/settings`, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.DONATION_READ)],
  }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const settings = await taxReceiptService.getSettings(organizationId);
    return sendSuccess(reply, settings);
  });

  app.put(`${basePath}/settings`, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.ORG_MANAGE_SETTINGS), auditLog('receipt_settings', 'update')],
  }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const data = updateReceiptSettingsSchema.parse(request.body);
    const settings = await taxReceiptService.updateSettings(organizationId, data);
    return sendSuccess(reply, settings);
  });

  app.get(`${basePath}/log`, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.DONATION_READ)],
  }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const filters = receiptLogFiltersSchema.parse(request.query);
    const result = await taxReceiptService.getReceiptLog(organizationId, filters);
    return sendPaginated(reply, result.data, result.pagination);
  });

  app.get(`${basePath}/:donationId/receipt.pdf`, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.DONATION_READ)],
  }, async (request, reply) => {
    const { organizationId, userId } = request.tenant!;
    const { donationId } = request.params as { donationId: string };
    const result = await taxReceiptService.generateIndividualPdf(organizationId, donationId, userId);
    return sendSuccess(reply, result);
  });

  app.post(`${basePath}/:donationId/send`, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.DONATION_READ), auditLog('tax_receipt', 'create')],
  }, async (request, reply) => {
    const { organizationId, userId } = request.tenant!;
    const { donationId } = request.params as { donationId: string };
    const result = await taxReceiptService.sendIndividualReceipt(organizationId, donationId, userId);
    return sendSuccess(reply, result);
  });

  app.get(`${basePath}/year-end/:year/preview`, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.DONATION_READ)],
  }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { year } = request.params as { year: string };
    const { contactId } = request.query as { contactId: string };
    const preview = await taxReceiptService.getYearEndPreview(organizationId, Number(year), contactId);
    return sendSuccess(reply, preview);
  });

  app.get(`${basePath}/year-end/:year/:contactId/receipt.pdf`, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.DONATION_READ)],
  }, async (request, reply) => {
    const { organizationId, userId } = request.tenant!;
    const { year, contactId } = request.params as { year: string; contactId: string };
    const result = await taxReceiptService.generateYearEndPdf(organizationId, Number(year), contactId, userId);
    return sendSuccess(reply, result);
  });

  app.post(`${basePath}/year-end/:year/:contactId/send`, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.DONATION_READ), auditLog('tax_receipt', 'create')],
  }, async (request, reply) => {
    const { organizationId, userId } = request.tenant!;
    const { year, contactId } = request.params as { year: string; contactId: string };
    const result = await taxReceiptService.sendYearEndReceipt(organizationId, Number(year), contactId, userId);
    return sendSuccess(reply, result);
  });

  app.post(`${basePath}/year-end/:year/batch`, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.DONATION_CREATE), auditLog('tax_receipt', 'create')],
  }, async (request, reply) => {
    const { organizationId, userId } = request.tenant!;
    const { year } = request.params as { year: string };
    const opts = batchGenerateSchema.parse(request.body);
    const result = await taxReceiptService.batchGenerate(organizationId, Number(year), opts, userId);
    return sendCreated(reply, result);
  });

  app.get(`${basePath}/year-end/:year/batch/:batchId/status`, {
    preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.DONATION_READ)],
  }, async (request, reply) => {
    const { organizationId } = request.tenant!;
    const { batchId } = request.params as { batchId: string };
    const status = await taxReceiptService.getBatchStatus(organizationId, batchId);
    return sendSuccess(reply, status);
  });
}
