import type { FastifyInstance, FastifyRequest } from 'fastify';
import { requireTenantContext } from '../../infrastructure/auth/middleware.js';
import { requirePermission } from '../../infrastructure/auth/middleware.js';
import { sendOk, sendCreated } from '../../infrastructure/http/responses.js';
import { complianceService } from './service.js';
import {
  createDataRequestSchema,
  updateConsentSchema,
  dataRetentionPolicySchema,
} from './validation.js';
import { auditLog } from '../../infrastructure/audit/index.js';

export async function complianceRoutes(server: FastifyInstance) {
  // Data export request (GDPR Article 20 — Right to Data Portability)
  server.post(
    '/api/compliance/data-requests/export',
    { preHandler: [requireTenantContext(), requirePermission('CONTACT_DELETE')] },
    async (request: FastifyRequest, reply) => {
      const { contactId, type } = createDataRequestSchema.parse(request.body);
      const orgId = request.user!.organizationId!;

      const { request: dataRequest, data } = await complianceService.requestDataExport(
        orgId,
        contactId,
        '', // email resolved from contact
        request.user!.id
      );

      await auditLog(request, 'create', 'data_request', dataRequest.id, {
        type: 'export',
        contactId,
      });
      return sendCreated(reply, { request: dataRequest, data });
    }
  );

  // Data erasure request (GDPR Article 17 — Right to Erasure)
  server.post(
    '/api/compliance/data-requests/erasure',
    { preHandler: [requireTenantContext(), requirePermission('CONTACT_DELETE')] },
    async (request: FastifyRequest, reply) => {
      const { contactId } = createDataRequestSchema.parse(request.body);
      const orgId = request.user!.organizationId!;

      const dataRequest = await complianceService.requestDataErasure(
        orgId,
        contactId,
        '',
        request.user!.id
      );

      await auditLog(request, 'delete', 'data_request', dataRequest.id, {
        type: 'erasure',
        contactId,
      });
      return sendCreated(reply, dataRequest);
    }
  );

  // List data requests
  server.get(
    '/api/compliance/data-requests',
    { preHandler: [requireTenantContext(), requirePermission('CONTACT_READ')] },
    async (request: FastifyRequest, reply) => {
      const orgId = request.user!.organizationId!;
      const query = request.query as { limit?: string; offset?: string };
      const result = await complianceService.listDataRequests(
        orgId,
        Number(query.limit) || 50,
        Number(query.offset) || 0
      );
      return sendOk(reply, result.data, { total: result.total });
    }
  );

  // Get single data request
  server.get(
    '/api/compliance/data-requests/:id',
    { preHandler: [requireTenantContext(), requirePermission('CONTACT_READ')] },
    async (request: FastifyRequest, reply) => {
      const { id } = request.params as { id: string };
      const orgId = request.user!.organizationId!;
      const result = await complianceService.getDataRequest(orgId, id);
      return sendOk(reply, result);
    }
  );

  // Consent management
  server.post(
    '/api/compliance/consent',
    { preHandler: [requireTenantContext(), requirePermission('CONTACT_UPDATE')] },
    async (request: FastifyRequest, reply) => {
      const { contactId, consentType, granted, source } = updateConsentSchema.parse(request.body);
      const orgId = request.user!.organizationId!;
      const ip = request.ip;

      const result = await complianceService.updateConsent(
        orgId,
        contactId,
        consentType,
        granted,
        ip,
        source
      );
      await auditLog(request, granted ? 'create' : 'delete', 'consent', result.id, {
        contactId,
        consentType,
        granted,
      });
      return sendOk(reply, result);
    }
  );

  server.get(
    '/api/compliance/consent/:contactId',
    { preHandler: [requireTenantContext(), requirePermission('CONTACT_READ')] },
    async (request: FastifyRequest, reply) => {
      const { contactId } = request.params as { contactId: string };
      const orgId = request.user!.organizationId!;
      const result = await complianceService.getConsentsForContact(orgId, contactId);
      return sendOk(reply, result);
    }
  );

  // Data retention policies
  server.get(
    '/api/compliance/retention-policies',
    { preHandler: [requireTenantContext(), requirePermission('ORG_MANAGE')] },
    async (request: FastifyRequest, reply) => {
      const orgId = request.user!.organizationId!;
      const result = await complianceService.getRetentionPolicies(orgId);
      return sendOk(reply, result);
    }
  );

  server.put(
    '/api/compliance/retention-policies',
    { preHandler: [requireTenantContext(), requirePermission('ORG_MANAGE')] },
    async (request: FastifyRequest, reply) => {
      const { entityType, retentionDays, action, enabled } = dataRetentionPolicySchema.parse(
        request.body
      );
      const orgId = request.user!.organizationId!;

      const result = await complianceService.upsertRetentionPolicy(
        orgId,
        entityType,
        retentionDays,
        action,
        enabled
      );
      await auditLog(request, 'update', 'retention_policy', result.id, {
        entityType,
        retentionDays,
        action,
        enabled,
      });
      return sendOk(reply, result);
    }
  );
}
