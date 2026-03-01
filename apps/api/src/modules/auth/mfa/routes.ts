/**
 * MFA Routes
 *
 * Endpoints for multi-factor authentication enrollment and verification.
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { dbClient } from '../../../infrastructure/database/client-adapter.js';
import { validateBody } from '../../../infrastructure/http/validation.js';
import { mfaRateLimitConfig } from '../../../infrastructure/http/rate-limit.js';
import { createServiceLogger } from '../../../infrastructure/observability/index.js';
import { requireAuth } from '../../../infrastructure/auth/guards.js';
import { createTOTPService } from './totp.service.js';

const logger = createServiceLogger('mfa-routes');

// =============================================================================
// Schemas
// =============================================================================

const enrollSchema = z.object({
  email: z.string().email(),
});

const verifyEnrollmentSchema = z.object({
  code: z.string().min(6).max(6),
});

const verifyChallengeSchema = z.object({
  code: z.string().min(6).max(16), // TOTP (6) or recovery code (16)
});

// =============================================================================
// Routes
// =============================================================================

export async function mfaRoutes(server: FastifyInstance) {
  const totpService = createTOTPService(dbClient, { appName: 'DonorLens' });

  // Start MFA enrollment
  server.post(
    '/api/auth/mfa/enroll',
    { preHandler: requireAuth },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const userId = request.user!.id;
      const { email } = validateBody(request, enrollSchema);

      try {
        const enrollment = await totpService.generateEnrollment(userId, email);

        logger.info({ userId }, 'MFA enrollment initiated');

        return reply.send({
          message: 'MFA enrollment started. Scan the QR code with your authenticator app.',
          data: {
            qrCodeUrl: enrollment.qrCodeUrl,
            qrCodeDataUrl: enrollment.qrCodeDataUrl,
            secret: enrollment.secret,
            recoveryCodes: enrollment.recoveryCodes,
          },
        });
      } catch (error: any) {
        logger.error({ userId, error }, 'MFA enrollment failed');
        throw error;
      }
    }
  );

  // Verify MFA enrollment (rate limited)
  server.post(
    '/api/auth/mfa/verify-enrollment',
    {
      preHandler: requireAuth,
      config: { rateLimit: mfaRateLimitConfig },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const userId = request.user!.id;
      const { code } = validateBody(request, verifyEnrollmentSchema);

      try {
        const verified = await totpService.verifyEnrollment(userId, code);

        if (!verified) {
          return reply.status(400).send({
            error: {
              message: 'Invalid verification code',
              code: 'INVALID_CODE',
            },
          });
        }

        logger.info({ userId }, 'MFA enrollment verified');

        return reply.send({
          message: 'MFA has been enabled successfully',
          data: { mfaEnabled: true },
        });
      } catch (error: any) {
        logger.error({ userId, error }, 'MFA verification failed');
        throw error;
      }
    }
  );

  // Verify MFA challenge during login (rate limited)
  server.post(
    '/api/auth/mfa/verify-challenge',
    {
      preHandler: requireAuth,
      config: { rateLimit: mfaRateLimitConfig },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const userId = request.user!.id;
      const { code } = validateBody(request, verifyChallengeSchema);

      try {
        const verified = await totpService.verifyChallenge(userId, code);

        if (!verified) {
          return reply.status(400).send({
            error: {
              message: 'Invalid MFA code',
              code: 'INVALID_MFA_CODE',
            },
          });
        }

        logger.info({ userId }, 'MFA challenge verified');

        return reply.send({
          message: 'MFA verification successful',
          data: { verified: true },
        });
      } catch (error: any) {
        logger.error({ userId, error }, 'MFA challenge failed');
        throw error;
      }
    }
  );

  // Disable MFA
  server.post(
    '/api/auth/mfa/disable',
    { preHandler: requireAuth },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const userId = request.user!.id;

      try {
        await totpService.disableMFA(userId);

        logger.info({ userId }, 'MFA disabled');

        return reply.send({
          message: 'MFA has been disabled',
          data: { mfaEnabled: false },
        });
      } catch (error: any) {
        logger.error({ userId, error }, 'Failed to disable MFA');
        throw error;
      }
    }
  );

  // Regenerate recovery codes
  server.post(
    '/api/auth/mfa/recovery-codes',
    { preHandler: requireAuth },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const userId = request.user!.id;

      try {
        const recoveryCodes = await totpService.regenerateRecoveryCodes(userId);

        logger.info({ userId }, 'Recovery codes regenerated');

        return reply.send({
          message: 'New recovery codes generated. Save these securely.',
          data: { recoveryCodes },
        });
      } catch (error: any) {
        logger.error({ userId, error }, 'Failed to regenerate recovery codes');
        throw error;
      }
    }
  );

  // Get MFA status
  server.get(
    '/api/auth/mfa/status',
    { preHandler: requireAuth },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const userId = request.user!.id;

      try {
        const enabled = await totpService.isMFAEnabled(userId);

        return reply.send({
          data: { mfaEnabled: enabled },
        });
      } catch (error: any) {
        logger.error({ userId, error }, 'Failed to get MFA status');
        throw error;
      }
    }
  );
}
