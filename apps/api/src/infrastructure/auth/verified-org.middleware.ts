/**
 * Verified Org Middleware
 *
 * Guards payment-collection endpoints behind org verification.
 * Organizations must complete onboarding and pass admin review before
 * they can accept donations or connect Stripe.
 *
 * Usage:
 *   app.post('/api/donations', {
 *     preHandler: [requireAuth, requireTenantContext(), requireVerifiedOrg],
 *   }, handler);
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import { pool } from '../database/client.js';

/**
 * Fetches the org's verification_status from the database.
 * Uses a lightweight direct query — no service layer to avoid circular deps.
 */
async function getOrgVerificationStatus(organizationId: string): Promise<string | null> {
  const result = await pool.query(
    `SELECT verification_status FROM organizations WHERE id = $1 AND deleted_at IS NULL`,
    [organizationId]
  );
  return result.rows[0]?.verification_status ?? null;
}

/**
 * Middleware: require organization to be `verified` before proceeding.
 * Returns 403 with a structured error if the org is unverified, pending, rejected, or suspended.
 */
export async function requireVerifiedOrg(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const tenant = (request as any).tenant as { organizationId: string } | undefined;

  if (!tenant?.organizationId) {
    return reply.status(403).send({
      error: {
        message: 'Organization context required',
        code: 'ORG_CONTEXT_MISSING',
      },
    });
  }

  const status = await getOrgVerificationStatus(tenant.organizationId);

  if (status === 'verified') {
    return; // Allow through
  }

  const messages: Record<string, string> = {
    unverified:
      'Your organization must complete the onboarding process and be verified before you can collect payments.',
    pending:
      'Your organization verification is under review. Payment collection will be enabled once approved.',
    rejected:
      'Your organization verification was not approved. Please contact support to resolve this.',
    suspended: 'Your organization has been suspended. Please contact support.',
  };

  const codes: Record<string, string> = {
    unverified: 'ORG_NOT_VERIFIED',
    pending: 'ORG_VERIFICATION_PENDING',
    rejected: 'ORG_VERIFICATION_REJECTED',
    suspended: 'ORG_SUSPENDED',
  };

  const resolvedStatus = status ?? 'unverified';

  return reply.status(403).send({
    error: {
      message: messages[resolvedStatus] ?? messages.unverified,
      code: codes[resolvedStatus] ?? 'ORG_NOT_VERIFIED',
      verificationStatus: resolvedStatus,
      helpUrl: '/onboarding',
    },
  });
}
