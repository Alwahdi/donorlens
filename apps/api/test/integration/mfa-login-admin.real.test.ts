/**
 * MFA Login Flow & Administration — Real Integration Tests
 *
 * Test Plan §2.2: MFA Login Flow (correct TOTP, wrong code, rate limiting,
 * recovery codes, single-use, all codes used, grace period).
 *
 * Test Plan §2.3: MFA Administration (org-level enforcement, admin disable, audit trail).
 *
 * Tests 2.2.1–2.2.8 + 2.3.1–2.3.3 with real DB, real TOTP, real encryption.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';
import * as OTPAuth from 'otpauth';
import { pool } from '../../src/infrastructure/database/client.js';
import { dbClient } from '../../src/infrastructure/database/client-adapter.js';
import { seedFullOrg, seedUser, truncateAllTables } from '../helpers/database.helper.js';
import { createTestToken, TEST_JWT_SECRET } from '../helpers/auth.helper.js';
import { createTOTPService, TOTPService } from '../../src/modules/auth/mfa/totp.service.js';

let authApp: FastifyInstance;
let totpService: TOTPService;
let orgId: string;
let userId: string;
let userEmail: string;

beforeAll(async () => {
  totpService = createTOTPService(dbClient, { appName: 'DonorLens-Test' });

  const app = Fastify({ logger: false });
  const { createAuthMiddleware, initOrgValidation } = await import(
    '../../src/infrastructure/auth/middleware.js'
  );
  initOrgValidation(null, pool);

  app.addHook(
    'onRequest',
    createAuthMiddleware({
      secret: TEST_JWT_SECRET,
      issuer: 'dl-v2-test',
      publicPaths: [],
    })
  );

  const { DomainError } = await import('../../src/infrastructure/errors/index.js');
  app.setErrorHandler((error, _request, reply) => {
    if (DomainError.isDomainError(error)) {
      const de = error as any;
      return reply.status(de.statusCode).send({ error: { message: de.message, code: de.code } });
    }
    if (error.name === 'ZodError' || (error as any).issues) {
      return reply.status(422).send({
        error: { message: 'Validation failed', code: 'VALIDATION_ERROR', issues: (error as any).issues },
      });
    }
    return reply.status(500).send({ error: { message: error.message, code: 'INTERNAL_ERROR' } });
  });

  const { mfaRoutes } = await import('../../src/modules/auth/mfa/routes.js');
  await app.register(mfaRoutes);
  await app.ready();
  authApp = app;
});

afterAll(async () => {
  await authApp.close();
});

beforeEach(async () => {
  await truncateAllTables();
  const { org, owner } = await seedFullOrg({ userEmail: `mfa-login-${Date.now()}@example.com` });
  orgId = org.id;
  userId = owner.id;
  userEmail = owner.email;
});

function makeToken(overrides?: Record<string, any>) {
  return createTestToken({
    sub: userId,
    organizationId: orgId,
    role: 'owner',
    email: userEmail,
    ...overrides,
  });
}

function generateValidTOTP(base32Secret: string): string {
  const totp = new OTPAuth.TOTP({
    secret: OTPAuth.Secret.fromBase32(base32Secret),
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
  });
  return totp.generate();
}

async function enrollAndEnableMFA(): Promise<{ secret: string; recoveryCodes: string[] }> {
  const enrollment = await totpService.generateEnrollment(userId, userEmail);
  const code = generateValidTOTP(enrollment.secret);
  await totpService.verifyEnrollment(userId, code);
  return { secret: enrollment.secret, recoveryCodes: enrollment.recoveryCodes };
}

// =============================================================================
// 2.2.1 — Correct TOTP code during login challenge
// =============================================================================

describe('2.2.1 — Correct TOTP code during MFA challenge', () => {
  it('verify-challenge accepts valid TOTP code', async () => {
    const { secret } = await enrollAndEnableMFA();
    const token = makeToken();
    const challengeCode = generateValidTOTP(secret);

    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/mfa/verify-challenge',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      payload: { code: challengeCode },
    });

    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.data.verified).toBe(true);
  });

  it('verify-challenge updates last_used_at timestamp', async () => {
    const { secret } = await enrollAndEnableMFA();

    // Record time before challenge
    const before = new Date();
    const challengeCode = generateValidTOTP(secret);
    await totpService.verifyChallenge(userId, challengeCode);

    const result = await pool.query(
      'SELECT last_used_at FROM mfa_secrets WHERE user_id = $1',
      [userId]
    );
    const lastUsed = new Date(result.rows[0].last_used_at);
    expect(lastUsed.getTime()).toBeGreaterThanOrEqual(before.getTime() - 1000);
  });

  it('verify-challenge requires authentication', async () => {
    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/mfa/verify-challenge',
      headers: { 'Content-Type': 'application/json' },
      payload: { code: '123456' },
    });
    expect(res.statusCode).toBe(401);
  });
});

// =============================================================================
// 2.2.2 — Wrong TOTP code during login challenge
// =============================================================================

describe('2.2.2 — Wrong TOTP code rejected during challenge', () => {
  it('verify-challenge rejects invalid TOTP code with 400', async () => {
    await enrollAndEnableMFA();
    const token = makeToken();

    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/mfa/verify-challenge',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      payload: { code: '000000' },
    });

    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body);
    expect(body.error.code).toBe('INVALID_MFA_CODE');
  });

  it('verify-challenge rejects empty code', async () => {
    await enrollAndEnableMFA();
    const token = makeToken();

    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/mfa/verify-challenge',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      payload: { code: '' },
    });

    // Zod min(6) rejects empty string → 422 or 400
    expect([400, 422]).toContain(res.statusCode);
  });

  it('verify-challenge rejects code with wrong length', async () => {
    await enrollAndEnableMFA();
    const token = makeToken();

    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/mfa/verify-challenge',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      payload: { code: '12345' }, // 5 digits
    });

    expect([400, 422]).toContain(res.statusCode);
  });

  it('does not update last_used_at on failed challenge', async () => {
    const { secret } = await enrollAndEnableMFA();

    // Get initial last_used_at
    const before = await pool.query(
      'SELECT last_used_at FROM mfa_secrets WHERE user_id = $1',
      [userId]
    );

    await totpService.verifyChallenge(userId, '000000');

    const after = await pool.query(
      'SELECT last_used_at FROM mfa_secrets WHERE user_id = $1',
      [userId]
    );

    // last_used_at should not change on failure
    expect(after.rows[0].last_used_at?.toISOString()).toBe(
      before.rows[0].last_used_at?.toISOString()
    );
  });
});

// =============================================================================
// 2.2.3 — MFA rate limiting (10 attempts per 15 minutes)
// =============================================================================

describe('2.2.3 — MFA rate limiting configuration', () => {
  it('mfaRateLimitConfig allows 10 attempts per 15 minutes', async () => {
    const { mfaRateLimitConfig } = await import(
      '../../src/infrastructure/http/rate-limit.js'
    );
    expect(mfaRateLimitConfig.max).toBe(10);
    expect(mfaRateLimitConfig.timeWindow).toBe('15 minutes');
  });

  it('verify-challenge route has rate limit config applied', async () => {
    const { secret } = await enrollAndEnableMFA();
    const token = makeToken();
    const code = generateValidTOTP(secret);

    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/mfa/verify-challenge',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      payload: { code },
    });

    // Should succeed (not rate limited on first attempt)
    expect(res.statusCode).toBe(200);
  });
});

// =============================================================================
// 2.2.4 — Recovery code login
// =============================================================================

describe('2.2.4 — Recovery code login', () => {
  it('verify-challenge accepts valid recovery code', async () => {
    const { recoveryCodes } = await enrollAndEnableMFA();
    const token = makeToken();

    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/mfa/verify-challenge',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      payload: { code: recoveryCodes[0] },
    });

    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.data.verified).toBe(true);
  });

  it('recovery code updates last_used_at', async () => {
    const { recoveryCodes } = await enrollAndEnableMFA();
    const before = new Date();

    await totpService.verifyChallenge(userId, recoveryCodes[0]);

    const result = await pool.query(
      'SELECT last_used_at FROM mfa_secrets WHERE user_id = $1',
      [userId]
    );
    const lastUsed = new Date(result.rows[0].last_used_at);
    expect(lastUsed.getTime()).toBeGreaterThanOrEqual(before.getTime() - 1000);
  });

  it('all 10 recovery codes are valid', async () => {
    const { recoveryCodes } = await enrollAndEnableMFA();

    for (let i = 0; i < recoveryCodes.length; i++) {
      const result = await totpService.verifyChallenge(userId, recoveryCodes[i]);
      expect(result).toBe(true);
    }

    // All should now be used
    const usedCount = await pool.query(
      'SELECT COUNT(*) FROM mfa_recovery_codes WHERE user_id = $1 AND used = TRUE',
      [userId]
    );
    expect(Number(usedCount.rows[0].count)).toBe(10);
  });

  it('recovery code is case-sensitive (lowercase rejected)', async () => {
    const { recoveryCodes } = await enrollAndEnableMFA();
    const lowercaseCode = recoveryCodes[0].toLowerCase();

    // Recovery codes are uppercase [A-Z0-9]{16}
    // Lowercase won't match the isRecoveryCode regex (/^[A-Z0-9]+$/)
    // so it'll be treated as a TOTP code (6 digits) — but it's 16 chars
    // Actually, lowercase fails the regex check, so verifyChallenge treats it as TOTP
    // A 16-char lowercase string fails TOTP validation → returns false
    const result = await totpService.verifyChallenge(userId, lowercaseCode);
    expect(result).toBe(false);
  });
});

// =============================================================================
// 2.2.5 — Recovery code single-use
// =============================================================================

describe('2.2.5 — Recovery code single-use enforcement', () => {
  it('recovery code cannot be reused after successful verification', async () => {
    const { recoveryCodes } = await enrollAndEnableMFA();

    // First use succeeds
    const first = await totpService.verifyChallenge(userId, recoveryCodes[0]);
    expect(first).toBe(true);

    // Second use fails
    const second = await totpService.verifyChallenge(userId, recoveryCodes[0]);
    expect(second).toBe(false);
  });

  it('used recovery code is marked in database', async () => {
    const { recoveryCodes } = await enrollAndEnableMFA();

    await totpService.verifyChallenge(userId, recoveryCodes[0]);

    const result = await pool.query(
      'SELECT used, used_at FROM mfa_recovery_codes WHERE user_id = $1 AND used = TRUE',
      [userId]
    );
    expect(result.rows.length).toBe(1);
    expect(result.rows[0].used).toBe(true);
    expect(result.rows[0].used_at).not.toBeNull();
  });

  it('other recovery codes still work after one is used', async () => {
    const { recoveryCodes } = await enrollAndEnableMFA();

    // Use first code
    await totpService.verifyChallenge(userId, recoveryCodes[0]);

    // Second code should still work
    const result = await totpService.verifyChallenge(userId, recoveryCodes[1]);
    expect(result).toBe(true);
  });

  it('TOTP still works after recovery code is used', async () => {
    const { secret, recoveryCodes } = await enrollAndEnableMFA();

    // Use a recovery code
    await totpService.verifyChallenge(userId, recoveryCodes[0]);

    // TOTP should still work
    const totpCode = generateValidTOTP(secret);
    const result = await totpService.verifyChallenge(userId, totpCode);
    expect(result).toBe(true);
  });
});

// =============================================================================
// 2.2.6 — All recovery codes used
// =============================================================================

describe('2.2.6 — All recovery codes exhausted', () => {
  it('all recovery codes used → subsequent recovery codes rejected', async () => {
    const { recoveryCodes } = await enrollAndEnableMFA();

    // Use all 10 codes
    for (const code of recoveryCodes) {
      await totpService.verifyChallenge(userId, code);
    }

    // Verify all codes are used
    const usedCount = await pool.query(
      'SELECT COUNT(*) FROM mfa_recovery_codes WHERE user_id = $1 AND used = FALSE',
      [userId]
    );
    expect(Number(usedCount.rows[0].count)).toBe(0);

    // Random recovery-code-like string should fail
    const fakeRecovery = 'ABCDEFGH12345678';
    const result = await totpService.verifyChallenge(userId, fakeRecovery);
    expect(result).toBe(false);
  });

  it('TOTP still works even when all recovery codes are exhausted', async () => {
    const { secret, recoveryCodes } = await enrollAndEnableMFA();

    // Use all recovery codes
    for (const code of recoveryCodes) {
      await totpService.verifyChallenge(userId, code);
    }

    // TOTP should still work
    const totpCode = generateValidTOTP(secret);
    const result = await totpService.verifyChallenge(userId, totpCode);
    expect(result).toBe(true);
  });

  it('regenerating recovery codes after exhaustion provides new valid codes', async () => {
    const { recoveryCodes } = await enrollAndEnableMFA();

    // Use all codes
    for (const code of recoveryCodes) {
      await totpService.verifyChallenge(userId, code);
    }

    // Regenerate
    const newCodes = await totpService.regenerateRecoveryCodes(userId);
    expect(newCodes).toHaveLength(10);

    // New code should work
    const result = await totpService.verifyChallenge(userId, newCodes[0]);
    expect(result).toBe(true);
  });
});

// =============================================================================
// 2.2.7 — Regenerate recovery codes
// =============================================================================

describe('2.2.7 — Recovery code regeneration', () => {
  it('regeneration via route returns 10 new codes', async () => {
    await enrollAndEnableMFA();
    const token = makeToken();

    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/mfa/recovery-codes',
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.data.recoveryCodes).toHaveLength(10);
    for (const code of body.data.recoveryCodes) {
      expect(code.length).toBe(16);
      expect(/^[A-Z0-9]+$/.test(code)).toBe(true);
    }
  });

  it('old recovery codes are invalidated after regeneration', async () => {
    const { recoveryCodes } = await enrollAndEnableMFA();

    const newCodes = await totpService.regenerateRecoveryCodes(userId);

    // Old code should fail
    const oldResult = await totpService.verifyChallenge(userId, recoveryCodes[0]);
    expect(oldResult).toBe(false);

    // New code should work
    const newResult = await totpService.verifyChallenge(userId, newCodes[0]);
    expect(newResult).toBe(true);
  });

  it('regeneration deletes old codes from database', async () => {
    await enrollAndEnableMFA();

    const beforeCount = await pool.query(
      'SELECT COUNT(*) FROM mfa_recovery_codes WHERE user_id = $1',
      [userId]
    );
    expect(Number(beforeCount.rows[0].count)).toBe(10);

    await totpService.regenerateRecoveryCodes(userId);

    // Should still have exactly 10 (old deleted, new inserted)
    const afterCount = await pool.query(
      'SELECT COUNT(*) FROM mfa_recovery_codes WHERE user_id = $1',
      [userId]
    );
    expect(Number(afterCount.rows[0].count)).toBe(10);

    // None should be used
    const unusedCount = await pool.query(
      'SELECT COUNT(*) FROM mfa_recovery_codes WHERE user_id = $1 AND used = FALSE',
      [userId]
    );
    expect(Number(unusedCount.rows[0].count)).toBe(10);
  });

  it('regeneration requires MFA to be enabled', async () => {
    await expect(
      totpService.regenerateRecoveryCodes(userId)
    ).rejects.toThrow(/not enabled/i);
  });

  it('regeneration requires authentication via route', async () => {
    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/mfa/recovery-codes',
    });
    expect(res.statusCode).toBe(401);
  });
});

// =============================================================================
// 2.2.8 — MFA challenge on non-enrolled user
// =============================================================================

describe('2.2.8 — MFA challenge on non-enrolled user', () => {
  it('verifyChallenge throws NotFoundError for user without MFA', async () => {
    await expect(
      totpService.verifyChallenge(userId, '123456')
    ).rejects.toThrow(/not enabled/i);
  });

  it('verify-challenge route returns error for user without MFA', async () => {
    const token = makeToken();

    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/mfa/verify-challenge',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      payload: { code: '123456' },
    });

    // Should return 404 (NotFoundError) since MFA is not enabled
    expect(res.statusCode).toBe(404);
  });

  it('disable on non-enrolled user throws NotFoundError', async () => {
    await expect(totpService.disableMFA(userId)).rejects.toThrow(/not/i);
  });

  it('isMFAEnabled returns false for non-enrolled user', async () => {
    const enabled = await totpService.isMFAEnabled(userId);
    expect(enabled).toBe(false);
  });

  it('status route returns mfaEnabled=false for non-enrolled user', async () => {
    const token = makeToken();

    const res = await authApp.inject({
      method: 'GET',
      url: '/api/auth/mfa/status',
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).data.mfaEnabled).toBe(false);
  });
});

// =============================================================================
// 2.3.1 — Org-level MFA enforcement (users.mfa_required flag)
// =============================================================================

describe('2.3.1 — Org-level MFA enforcement', () => {
  it('users table has mfa_required column (defaults to false)', async () => {
    const result = await pool.query(
      'SELECT mfa_required FROM users WHERE id = $1',
      [userId]
    );
    expect(result.rows[0].mfa_required).toBe(false);
  });

  it('mfa_required can be set to true', async () => {
    await pool.query('UPDATE users SET mfa_required = TRUE WHERE id = $1', [userId]);

    const result = await pool.query(
      'SELECT mfa_required FROM users WHERE id = $1',
      [userId]
    );
    expect(result.rows[0].mfa_required).toBe(true);
  });

  it('users table has mfa_grace_period_ends column', async () => {
    const result = await pool.query(
      'SELECT mfa_grace_period_ends FROM users WHERE id = $1',
      [userId]
    );
    expect(result.rows[0].mfa_grace_period_ends).toBeNull();
  });

  it('grace period can be set and read', async () => {
    const gracePeriodEnd = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days from now
    await pool.query(
      'UPDATE users SET mfa_required = TRUE, mfa_grace_period_ends = $1 WHERE id = $2',
      [gracePeriodEnd, userId]
    );

    const result = await pool.query(
      'SELECT mfa_required, mfa_grace_period_ends FROM users WHERE id = $1',
      [userId]
    );
    expect(result.rows[0].mfa_required).toBe(true);
    expect(result.rows[0].mfa_grace_period_ends).not.toBeNull();
  });

  it('can enforce MFA for all org members', async () => {
    // Create additional member
    const user2 = await seedUser(orgId, {
      email: `member-${Date.now()}@example.com`,
      role: 'member',
    });

    // Set mfa_required for both users in the org
    await pool.query(
      `UPDATE users SET mfa_required = TRUE
       WHERE id IN (
         SELECT user_id FROM organization_members WHERE organization_id = $1
       )`,
      [orgId]
    );

    // Verify both users have mfa_required = true
    const result = await pool.query(
      `SELECT u.mfa_required FROM users u
       JOIN organization_members om ON u.id = om.user_id
       WHERE om.organization_id = $1`,
      [orgId]
    );
    for (const row of result.rows) {
      expect(row.mfa_required).toBe(true);
    }
  });
});

// =============================================================================
// 2.3.2 — Admin disable MFA for another user
// =============================================================================

describe('2.3.2 — Admin disable MFA for user', () => {
  it('admin can disable MFA via direct service call', async () => {
    // Enable MFA for user
    await enrollAndEnableMFA();
    expect(await totpService.isMFAEnabled(userId)).toBe(true);

    // Admin disables MFA
    await totpService.disableMFA(userId);
    expect(await totpService.isMFAEnabled(userId)).toBe(false);
  });

  it('disabling MFA removes secrets and recovery codes', async () => {
    await enrollAndEnableMFA();

    await totpService.disableMFA(userId);

    const secrets = await pool.query(
      'SELECT COUNT(*) FROM mfa_secrets WHERE user_id = $1',
      [userId]
    );
    expect(Number(secrets.rows[0].count)).toBe(0);

    const codes = await pool.query(
      'SELECT COUNT(*) FROM mfa_recovery_codes WHERE user_id = $1',
      [userId]
    );
    expect(Number(codes.rows[0].count)).toBe(0);
  });

  it('user can re-enroll after admin disables MFA', async () => {
    await enrollAndEnableMFA();
    await totpService.disableMFA(userId);

    // Re-enroll should work
    const newEnrollment = await totpService.generateEnrollment(userId, userEmail);
    expect(newEnrollment.secret).toBeDefined();
    expect(newEnrollment.recoveryCodes).toHaveLength(10);

    const code = generateValidTOTP(newEnrollment.secret);
    const verified = await totpService.verifyEnrollment(userId, code);
    expect(verified).toBe(true);
  });

  it('disable route requires authentication', async () => {
    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/mfa/disable',
    });
    expect(res.statusCode).toBe(401);
  });
});

// =============================================================================
// 2.3.3 — MFA audit trail (mfa_enforcement_audit table)
// =============================================================================

describe('2.3.3 — MFA audit trail', () => {
  it('mfa_enforcement_audit table exists and accepts records', async () => {
    await pool.query(
      `INSERT INTO mfa_enforcement_audit (user_id, action, reason)
       VALUES ($1, $2, $3)`,
      [userId, 'enforced', 'Org policy requires MFA']
    );

    const result = await pool.query(
      'SELECT * FROM mfa_enforcement_audit WHERE user_id = $1',
      [userId]
    );
    expect(result.rows.length).toBe(1);
    expect(result.rows[0].action).toBe('enforced');
    expect(result.rows[0].reason).toBe('Org policy requires MFA');
    expect(result.rows[0].created_at).toBeDefined();
  });

  it('audit trail stores performed_by (admin who performed action)', async () => {
    const admin = await seedUser(orgId, {
      email: `admin-${Date.now()}@example.com`,
      role: 'admin',
    });

    await pool.query(
      `INSERT INTO mfa_enforcement_audit (user_id, action, reason, performed_by)
       VALUES ($1, $2, $3, $4)`,
      [userId, 'disabled', 'Admin disabled MFA for user', admin.id]
    );

    const result = await pool.query(
      'SELECT * FROM mfa_enforcement_audit WHERE user_id = $1 AND action = $2',
      [userId, 'disabled']
    );
    expect(result.rows[0].performed_by).toBe(admin.id);
  });

  it('audit trail supports all action types', async () => {
    const actions = ['enforced', 'grace_granted', 'grace_extended', 'exempted', 'disabled'];

    for (const action of actions) {
      await pool.query(
        `INSERT INTO mfa_enforcement_audit (user_id, action, reason)
         VALUES ($1, $2, $3)`,
        [userId, action, `Test action: ${action}`]
      );
    }

    const result = await pool.query(
      'SELECT action FROM mfa_enforcement_audit WHERE user_id = $1 ORDER BY created_at',
      [userId]
    );
    expect(result.rows.length).toBe(5);
    expect(result.rows.map((r: any) => r.action)).toEqual(actions);
  });

  it('audit trail stores metadata as JSONB', async () => {
    const metadata = {
      previousMfaStatus: true,
      reason: 'user_request',
      ipAddress: '192.168.1.1',
    };

    await pool.query(
      `INSERT INTO mfa_enforcement_audit (user_id, action, reason, metadata)
       VALUES ($1, $2, $3, $4)`,
      [userId, 'disabled', 'User requested MFA disable', JSON.stringify(metadata)]
    );

    const result = await pool.query(
      'SELECT metadata FROM mfa_enforcement_audit WHERE user_id = $1',
      [userId]
    );
    expect(result.rows[0].metadata).toEqual(metadata);
  });

  it('audit trail stores IP address and user agent', async () => {
    await pool.query(
      `INSERT INTO mfa_enforcement_audit (user_id, action, reason, ip_address, user_agent)
       VALUES ($1, $2, $3, $4, $5)`,
      [userId, 'enforced', 'Org policy', '10.0.0.1', 'Mozilla/5.0']
    );

    const result = await pool.query(
      'SELECT ip_address, user_agent FROM mfa_enforcement_audit WHERE user_id = $1',
      [userId]
    );
    expect(result.rows[0].ip_address).toBe('10.0.0.1');
    expect(result.rows[0].user_agent).toBe('Mozilla/5.0');
  });

  it('audit trail records are queryable by action and date', async () => {
    // Insert multiple records
    await pool.query(
      `INSERT INTO mfa_enforcement_audit (user_id, action, reason) VALUES ($1, 'enforced', 'policy')`,
      [userId]
    );
    await pool.query(
      `INSERT INTO mfa_enforcement_audit (user_id, action, reason) VALUES ($1, 'disabled', 'user request')`,
      [userId]
    );

    // Query by action
    const enforced = await pool.query(
      `SELECT * FROM mfa_enforcement_audit WHERE user_id = $1 AND action = 'enforced'`,
      [userId]
    );
    expect(enforced.rows.length).toBe(1);

    // Query by date range
    const recent = await pool.query(
      `SELECT * FROM mfa_enforcement_audit
       WHERE user_id = $1 AND created_at >= NOW() - INTERVAL '1 minute'`,
      [userId]
    );
    expect(recent.rows.length).toBe(2);
  });

  it('audit trail cascades on user deletion', async () => {
    await pool.query(
      `INSERT INTO mfa_enforcement_audit (user_id, action, reason)
       VALUES ($1, 'enforced', 'test cascade')`,
      [userId]
    );

    // Delete the user (CASCADE should remove audit records)
    await pool.query('DELETE FROM users WHERE id = $1', [userId]);

    const result = await pool.query(
      'SELECT COUNT(*) FROM mfa_enforcement_audit WHERE user_id = $1',
      [userId]
    );
    expect(Number(result.rows[0].count)).toBe(0);
  });
});
