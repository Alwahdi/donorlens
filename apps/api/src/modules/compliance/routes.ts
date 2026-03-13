import type { FastifyInstance, FastifyRequest } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { requirePermission } from '../../infrastructure/auth/rbac.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import { sendSuccess, sendCreated } from '../../infrastructure/http/response.js';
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
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_DELETE),
      ],
    },
    async (request: FastifyRequest, reply) => {
      const { contactId, type } = createDataRequestSchema.parse(request.body);
      const orgId = request.tenant!.organizationId;

      const { request: dataRequest, data } = await complianceService.requestDataExport(
        orgId,
        contactId,
        '', // email resolved from contact
        request.user!.id
      );

      await auditLog.log({
        organizationId: orgId,
        userId: request.user!.id,
        action: 'create',
        resourceType: 'data_request',
        resourceId: dataRequest.id,
        metadata: { type: 'export', contactId },
      });
      return sendCreated(reply, { request: dataRequest, data });
    }
  );

  // Data erasure request (GDPR Article 17 — Right to Erasure)
  server.post(
    '/api/compliance/data-requests/erasure',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_DELETE),
      ],
    },
    async (request: FastifyRequest, reply) => {
      const { contactId } = createDataRequestSchema.parse(request.body);
      const orgId = request.tenant!.organizationId;

      const dataRequest = await complianceService.requestDataErasure(
        orgId,
        contactId,
        '',
        request.user!.id
      );

      await auditLog.log({
        organizationId: orgId,
        userId: request.user!.id,
        action: 'delete',
        resourceType: 'data_request',
        resourceId: dataRequest.id,
        metadata: { type: 'erasure', contactId },
      });
      return sendCreated(reply, dataRequest);
    }
  );

  // List data requests
  server.get(
    '/api/compliance/data-requests',
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.CONTACT_READ)],
    },
    async (request: FastifyRequest, reply) => {
      const orgId = request.tenant!.organizationId;
      const query = request.query as { limit?: string; offset?: string };
      const result = await complianceService.listDataRequests(
        orgId,
        Number(query.limit) || 50,
        Number(query.offset) || 0
      );
      return sendSuccess(reply, { data: result.data, total: result.total });
    }
  );

  // Get single data request
  server.get(
    '/api/compliance/data-requests/:id',
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.CONTACT_READ)],
    },
    async (request: FastifyRequest, reply) => {
      const { id } = request.params as { id: string };
      const orgId = request.tenant!.organizationId;
      const result = await complianceService.getDataRequest(orgId, id);
      return sendSuccess(reply, result);
    }
  );

  // Consent management
  server.post(
    '/api/compliance/consent',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.CONTACT_UPDATE),
      ],
    },
    async (request: FastifyRequest, reply) => {
      const { contactId, consentType, granted, source } = updateConsentSchema.parse(request.body);
      const orgId = request.tenant!.organizationId;
      const ip = request.ip;

      const result = await complianceService.updateConsent(
        orgId,
        contactId,
        consentType,
        granted,
        ip,
        source
      );
      await auditLog.log({
        organizationId: orgId,
        userId: request.user!.id,
        action: granted ? 'create' : 'delete',
        resourceType: 'consent',
        resourceId: result.id,
        metadata: { contactId, consentType, granted },
      });
      return sendSuccess(reply, result);
    }
  );

  server.get(
    '/api/compliance/consent/:contactId',
    {
      preHandler: [requireAuth, requireTenantContext(), requirePermission(Permission.CONTACT_READ)],
    },
    async (request: FastifyRequest, reply) => {
      const { contactId } = request.params as { contactId: string };
      const orgId = request.tenant!.organizationId;
      const result = await complianceService.getConsentsForContact(orgId, contactId);
      return sendSuccess(reply, result);
    }
  );

  // Data retention policies
  server.get(
    '/api/compliance/retention-policies',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ORG_MANAGE_SETTINGS),
      ],
    },
    async (request: FastifyRequest, reply) => {
      const orgId = request.tenant!.organizationId;
      const result = await complianceService.getRetentionPolicies(orgId);
      return sendSuccess(reply, result);
    }
  );

  server.put(
    '/api/compliance/retention-policies',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ORG_MANAGE_SETTINGS),
      ],
    },
    async (request: FastifyRequest, reply) => {
      const { entityType, retentionDays, action, enabled } = dataRetentionPolicySchema.parse(
        request.body
      );
      const orgId = request.tenant!.organizationId;

      const result = await complianceService.upsertRetentionPolicy(
        orgId,
        entityType,
        retentionDays,
        action,
        enabled
      );
      await auditLog.log({
        organizationId: orgId,
        userId: request.user!.id,
        action: 'update',
        resourceType: 'retention_policy',
        resourceId: result.id,
        metadata: { entityType, retentionDays, action: action, enabled },
      });
      return sendSuccess(reply, result);
    }
  );
}
