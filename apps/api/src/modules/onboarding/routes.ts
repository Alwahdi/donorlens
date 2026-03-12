/**
 * Onboarding Routes
 *
 * Handles the org setup wizard + verification submission flow.
 * Also exposes admin endpoints for the verification review queue.
 *
 * Route overview:
 *   GET  /api/onboarding/status          — Current onboarding + verification state
 *   PUT  /api/onboarding/steps/profile   — Save org profile (Step 1)
 *   PUT  /api/onboarding/steps/nonprofit — Save nonprofit details (Step 2)
 *   PUT  /api/onboarding/steps/address   — Save address (Step 3)
 *   PUT  /api/onboarding/steps/leadership — Save leadership info (Step 4)
 *   POST /api/onboarding/submit          — Submit for verification (Step 5)
 *   GET  /api/onboarding/verification    — Get verification record + status
 *
 *   GET  /api/admin/onboarding/queue          — Admin: list verification queue
 *   POST /api/admin/onboarding/:orgId/review  — Admin: approve / reject / request-info
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requirePlatformAdmin } from '../../infrastructure/auth/platform-admin.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { sendSuccess, sendCreated } from '../../infrastructure/http/response.js';
import { auditLog } from '../../infrastructure/audit/middleware.js';
import { onboardingService } from './service.js';
import {
  saveOrgProfileSchema,
  saveNonprofitDetailsSchema,
  saveAddressSchema,
  saveLeadershipSchema,
  submitForVerificationSchema,
  verifyEINSchema,
  adminVerifySchema,
} from './validation.js';
import { validateAddress } from '../../infrastructure/validation/address-validation.js';

export async function onboardingRoutes(app: FastifyInstance): Promise<void> {
  const BASE = '/api/onboarding';
  const ADMIN_BASE = '/api/admin/onboarding';

  // -------------------------------------------------------------------------
  // GET /api/onboarding/status
  // Returns the full onboarding progress + verification status for the calling org.
  // -------------------------------------------------------------------------
  app.get(
    `${BASE}/status`,
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { organizationId, userId } = request.tenant!;

      // Bootstrap rows if this org was provisioned before the onboarding system
      await onboardingService.bootstrapOnboarding(organizationId, userId);

      const status = await onboardingService.getStatus(organizationId);
      return sendSuccess(reply, status);
    }
  );

  // -------------------------------------------------------------------------
  // PUT /api/onboarding/steps/profile — Step 1: Org Profile
  // -------------------------------------------------------------------------
  app.put(
    `${BASE}/steps/profile`,
    {
      preHandler: [requireAuth, requireTenantContext(), auditLog('onboarding', 'update')],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { organizationId, userId } = request.tenant!;
      await onboardingService.bootstrapOnboarding(organizationId, userId);
      const data = saveOrgProfileSchema.parse(request.body);

      const status = await onboardingService.saveOrgProfile(organizationId, data);
      return sendSuccess(reply, status);
    }
  );

  // -------------------------------------------------------------------------
  // PUT /api/onboarding/steps/nonprofit — Step 2: Nonprofit Details
  // -------------------------------------------------------------------------
  app.put(
    `${BASE}/steps/nonprofit`,
    {
      preHandler: [requireAuth, requireTenantContext(), auditLog('onboarding', 'update')],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { organizationId, userId } = request.tenant!;
      await onboardingService.bootstrapOnboarding(organizationId, userId);
      const data = saveNonprofitDetailsSchema.parse(request.body);

      const status = await onboardingService.saveNonprofitDetails(organizationId, data);
      return sendSuccess(reply, status);
    }
  );

  // -------------------------------------------------------------------------
  // PUT /api/onboarding/steps/address — Step 3: Address
  // -------------------------------------------------------------------------
  app.put(
    `${BASE}/steps/address`,
    {
      preHandler: [requireAuth, requireTenantContext(), auditLog('onboarding', 'update')],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { organizationId, userId } = request.tenant!;
      await onboardingService.bootstrapOnboarding(organizationId, userId);
      const data = saveAddressSchema.parse(request.body);

      const addrResult = await validateAddress({
        street1: data.addressLine1,
        street2: data.addressLine2 ?? undefined,
        city: data.city,
        state: data.state,
        zip: data.postalCode,
        country: data.country ?? 'US',
      });

      if (addrResult.errors.length > 0) {
        return reply.status(422).send({
          error: 'Invalid address',
          code: 'INVALID_ADDRESS',
          details: addrResult.errors,
        });
      }

      const saveData = addrResult.normalized
        ? {
            ...data,
            addressLine1: addrResult.normalized.street1,
            addressLine2: addrResult.normalized.street2,
            city: addrResult.normalized.city,
            state: addrResult.normalized.state,
            postalCode: addrResult.normalized.zip,
          }
        : data;

      const status = await onboardingService.saveAddress(organizationId, saveData);

      return sendSuccess(reply, {
        ...status,
        addressValidation: {
          warnings: addrResult.warnings,
          suggestions: addrResult.suggestions,
          normalized: addrResult.normalized,
        },
      });
    }
  );

  // -------------------------------------------------------------------------
  // PUT /api/onboarding/steps/leadership — Step 4: Leadership
  // -------------------------------------------------------------------------
  app.put(
    `${BASE}/steps/leadership`,
    {
      preHandler: [requireAuth, requireTenantContext(), auditLog('onboarding', 'update')],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { organizationId, userId } = request.tenant!;
      await onboardingService.bootstrapOnboarding(organizationId, userId);
      const data = saveLeadershipSchema.parse(request.body);

      const status = await onboardingService.saveLeadership(organizationId, userId, data);
      return sendSuccess(reply, status);
    }
  );

  // -------------------------------------------------------------------------
  // POST /api/onboarding/submit — Step 5: Submit for verification
  // -------------------------------------------------------------------------
  app.post(
    `${BASE}/submit`,
    {
      preHandler: [requireAuth, requireTenantContext(), auditLog('onboarding', 'create')],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { organizationId } = request.tenant!;

      // Validate attestations
      submitForVerificationSchema.parse(request.body);

      const status = await onboardingService.submitForVerification(organizationId);
      reply.header('Location', `${BASE}/status`);
      return sendCreated(reply, status);
    }
  );

  // -------------------------------------------------------------------------
  // POST /api/onboarding/verify-ein — Quick EIN check against ProPublica
  // Does not persist — purely informational for the onboarding form UX.
  // -------------------------------------------------------------------------
  app.post(
    `${BASE}/verify-ein`,
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { ein, orgName } = verifyEINSchema.parse(request.body);
      const result = await onboardingService.checkEIN(ein, orgName);
      return sendSuccess(reply, result);
    }
  );

  // -------------------------------------------------------------------------
  // GET /api/onboarding/verification — Get verification record details
  // -------------------------------------------------------------------------
  app.get(
    `${BASE}/verification`,
    { preHandler: [requireAuth, requireTenantContext()] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { organizationId } = request.tenant!;
      const verification = await onboardingService.getVerification(organizationId);
      return sendSuccess(reply, verification);
    }
  );

  // ===========================================================================
  // ADMIN ROUTES — Platform administrators only
  // These require the caller to be a platform admin (role: 'platform_admin').
  // In production, scope these behind a separate admin app/JWT audience.
  // ===========================================================================

  // -------------------------------------------------------------------------
  // GET /api/admin/onboarding/queue — Verification queue
  // -------------------------------------------------------------------------
  app.get(
    `${ADMIN_BASE}/queue`,
    {
      preHandler: [requireAuth, requirePlatformAdmin],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { status = 'pending', page = 1, limit = 20 } = request.query as any;
      const result = await onboardingService.getVerificationQueue(
        status,
        Number(page),
        Number(limit)
      );
      return reply.send({
        data: result.data,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total: result.total,
          totalPages: Math.ceil(result.total / Number(limit)),
        },
      });
    }
  );

  // -------------------------------------------------------------------------
  // POST /api/admin/onboarding/:orgId/review — Approve / reject / request info
  // -------------------------------------------------------------------------
  app.post(
    `${ADMIN_BASE}/:orgId/review`,
    {
      preHandler: [
        requireAuth,
        requirePlatformAdmin,
        auditLog('organization_verification', 'update'),
      ],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { orgId } = request.params as { orgId: string };
      const reviewedBy = (request.user as any).id;
      const dto = adminVerifySchema.parse(request.body);

      await onboardingService.reviewVerification(orgId, reviewedBy, dto);
      return sendSuccess(reply, { message: 'Verification review recorded successfully' });
    }
  );
}
