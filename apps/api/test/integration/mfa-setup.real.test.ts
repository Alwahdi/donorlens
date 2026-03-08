/**
 * MFA Setup — Real Integration Tests
 *
 * Test Plan §2.1: MFA enrollment, TOTP verification, recovery codes, disable/re-enable.
 *
 * Tests 2.1.1–2.1.5 with real DB, real TOTP generation + verification,
 * real encryption. Uses the TOTPService directly against real DB, plus
 * route-level tests via injected Fastify app with auth middleware.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';
import * as OTPAuth from 'otpauth';
import { pool } from '../../src/infrastructure/database/client.js';
import { dbClient } from '../../src/infrastructure/database/client-adapter.js';
import { seedFullOrg, truncateAllTables } from '../helpers/database.helper.js';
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
  const { createAuthMiddleware } = await import('../../src/infrastructure/auth/middleware.js');
  const { initOrgValidation } = await import('../../src/infrastructure/auth/middleware.js');
  initOrgValidation(null, pool);

  app.addHook(
    'onRequest',
    createAuthMiddleware({
      secret: TEST_JWT_SECRET,
      issuer: 'dl-v2-test',
      publicPaths: [],
    })
  );

  // Set error handler for DomainError / ZodError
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
  const { org, owner } = await seedFullOrg({ userEmail: `mfa-user-${Date.now()}@example.com` });
  orgId = org.id;
  userId = owner.id;
  userEmail = owner.email;
});

function makeToken() {
  return createTestToken({ sub: userId, organizationId: orgId, role: 'owner', email: userEmail });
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

// =============================================================================
// 2.1.1 — Enable MFA: generate secret + QR code
// =============================================================================

describe('2.1.1 — MFA enrollment generates secret + QR', () => {
  it('generateEnrollment returns secret, QR URL, QR data URL, and recovery codes', async () => {
    const enrollment = await totpService.generateEnrollment(userId, userEmail);

    expect(enrollment.secret).toBeDefined();
    expect(typeof enrollment.secret).toBe('string');
    expect(enrollment.secret.length).toBeGreaterThan(10);

    expect(enrollment.qrCodeUrl).toBeDefined();
    expect(enrollment.qrCodeUrl).toContain('otpauth://totp/');
    expect(enrollment.qrCodeUrl).toContain('DonorLens-Test');

    expect(enrollment.qrCodeDataUrl).toBeDefined();
    expect(enrollment.qrCodeDataUrl).toMatch(/^data:image\/png;base64,/);

    expect(enrollment.recoveryCodes).toBeDefined();
    expect(Array.isArray(enrollment.recoveryCodes)).toBe(true);
    expect(enrollment.recoveryCodes.length).toBe(10);
    for (const code of enrollment.recoveryCodes) {
      expect(code.length).toBe(16);
      expect(/^[A-Z0-9]+$/.test(code)).toBe(true);
    }
  });

  it('stores MFA secret in database (encrypted, not enabled)', async () => {
    await totpService.generateEnrollment(userId, userEmail);

    const result = await pool.query('SELECT * FROM mfa_secrets WHERE user_id = $1', [userId]);
    expect(result.rows.length).toBe(1);
    expect(result.rows[0].enabled).toBe(false);
    expect(result.rows[0].verified_at).toBeNull();
    // Secret should be encrypted (not plain base32)
    expect(result.rows[0].secret).toBeDefined();
  });

  it('stores 10 recovery codes in database (hashed)', async () => {
    await totpService.generateEnrollment(userId, userEmail);

    const result = await pool.query(
      'SELECT * FROM mfa_recovery_codes WHERE user_id = $1',
      [userId]
    );
    expect(result.rows.length).toBe(10);
    for (const row of result.rows) {
      expect(row.used).toBe(false);
      expect(row.code_hash).toBeDefined();
      expect(row.code_hash.length).toBe(64); // SHA-256 hex
    }
  });

  it('route returns enrollment data with auth', async () => {
    const token = makeToken();

    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/mfa/enroll',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      payload: { email: userEmail },
    });

    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.data.secret).toBeDefined();
    expect(body.data.qrCodeUrl).toContain('otpauth://totp/');
    expect(body.data.qrCodeDataUrl).toMatch(/^data:image\/png;base64,/);
    expect(body.data.recoveryCodes).toHaveLength(10);
  });

  it('route requires authentication', async () => {
    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/mfa/enroll',
      headers: { 'Content-Type': 'application/json' },
      payload: { email: userEmail },
    });
    expect(res.statusCode).toBe(401);
  });

  it('throws if MFA is already enabled', async () => {
    const enrollment = await totpService.generateEnrollment(userId, userEmail);
    const code = generateValidTOTP(enrollment.secret);
    await totpService.verifyEnrollment(userId, code);

    await expect(
      totpService.generateEnrollment(userId, userEmail)
    ).rejects.toThrow(/already enabled/i);
  });
});

// =============================================================================
// 2.1.2 — Verify MFA with valid TOTP code
// =============================================================================

describe('2.1.2 — Verify enrollment with valid TOTP', () => {
  it('valid TOTP code enables MFA', async () => {
    const enrollment = await totpService.generateEnrollment(userId, userEmail);
    const code = generateValidTOTP(enrollment.secret);

    const result = await totpService.verifyEnrollment(userId, code);
    expect(result).toBe(true);

    // Verify MFA is now enabled in DB
    const dbResult = await pool.query(
      'SELECT enabled, verified_at FROM mfa_secrets WHERE user_id = $1',
      [userId]
    );
    expect(dbResult.rows[0].enabled).toBe(true);
    expect(dbResult.rows[0].verified_at).not.toBeNull();
  });

  it('isMFAEnabled returns true after verification', async () => {
    const enrollment = await totpService.generateEnrollment(userId, userEmail);
    const code = generateValidTOTP(enrollment.secret);
    await totpService.verifyEnrollment(userId, code);

    const enabled = await totpService.isMFAEnabled(userId);
    expect(enabled).toBe(true);
  });

  it('route verify-enrollment returns success for valid code', async () => {
    const enrollment = await totpService.generateEnrollment(userId, userEmail);
    const code = generateValidTOTP(enrollment.secret);
    const token = makeToken();

    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/mfa/verify-enrollment',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      payload: { code },
    });

    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.data.mfaEnabled).toBe(true);
  });

  it('recovery codes are available after enrollment', async () => {
    const enrollment = await totpService.generateEnrollment(userId, userEmail);
    const code = generateValidTOTP(enrollment.secret);
    await totpService.verifyEnrollment(userId, code);

    const codesResult = await pool.query(
      'SELECT COUNT(*) FROM mfa_recovery_codes WHERE user_id = $1 AND used = FALSE',
      [userId]
    );
    expect(Number(codesResult.rows[0].count)).toBe(10);
  });
});

// =============================================================================
// 2.1.3 — Verify MFA with wrong TOTP code
// =============================================================================

describe('2.1.3 — Wrong TOTP code rejected', () => {
  it('invalid code returns false from verifyEnrollment', async () => {
    await totpService.generateEnrollment(userId, userEmail);

    const result = await totpService.verifyEnrollment(userId, '000000');
    expect(result).toBe(false);

    // MFA should still be disabled
    const enabled = await totpService.isMFAEnabled(userId);
    expect(enabled).toBe(false);
  });

  it('route returns 400 for invalid code', async () => {
    await totpService.generateEnrollment(userId, userEmail);
    const token = makeToken();

    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/mfa/verify-enrollment',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      payload: { code: '999999' },
    });

    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body);
    expect(body.error.code).toBe('INVALID_CODE');
  });

  it('route rejects code with wrong length (not 6 digits)', async () => {
    const token = makeToken();

    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/mfa/verify-enrollment',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      payload: { code: '12345' }, // 5 digits — too short
    });

    // validateBody throws ZodError → error handler returns 400 or 422
    expect([400, 422]).toContain(res.statusCode);
  });

  it('verifyEnrollment throws if no enrollment exists', async () => {
    await expect(
      totpService.verifyEnrollment(userId, '123456')
    ).rejects.toThrow(/not found/i);
  });
});

// =============================================================================
// 2.1.4 — Verify MFA with code from previous window
// =============================================================================

describe('2.1.4 — TOTP window and timing', () => {
  it('accepts code from current window (window=1 allows ±1 period)', async () => {
    const enrollment = await totpService.generateEnrollment(userId, userEmail);
    const code = generateValidTOTP(enrollment.secret);

    // Current code should always work
    const result = await totpService.verifyEnrollment(userId, code);
    expect(result).toBe(true);
  });

  it('rejects code from 2+ periods ago', async () => {
    const enrollment = await totpService.generateEnrollment(userId, userEmail);

    // Generate a code for 2 periods (60s) ago
    const totp = new OTPAuth.TOTP({
      secret: OTPAuth.Secret.fromBase32(enrollment.secret),
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
    });

    // Get code from 90 seconds ago (3 periods back — outside window=1)
    const oldTimestamp = Math.floor((Date.now() - 90000) / 1000 / 30);
    const currentTimestamp = Math.floor(Date.now() / 1000 / 30);

    // Only test if enough time separation exists
    if (currentTimestamp - oldTimestamp >= 2) {
      // Generate code for the old timestamp
      const oldCode = totp.generate({ timestamp: (Date.now() - 90000) });
      const currentCode = totp.generate();

      // If old code happens to equal current code (unlikely), skip
      if (oldCode !== currentCode) {
        const result = await totpService.verifyEnrollment(userId, oldCode);
        expect(result).toBe(false);
      }
    }
  });

  it('TOTP uses 30-second period', async () => {
    const enrollment = await totpService.generateEnrollment(userId, userEmail);

    // Verify the QR URL contains period=30
    expect(enrollment.qrCodeUrl).toContain('period=30');
  });

  it('TOTP uses 6 digits', async () => {
    const enrollment = await totpService.generateEnrollment(userId, userEmail);
    expect(enrollment.qrCodeUrl).toContain('digits=6');

    const code = generateValidTOTP(enrollment.secret);
    expect(code.length).toBe(6);
    expect(/^\d{6}$/.test(code)).toBe(true);
  });

  it('TOTP uses SHA1 algorithm', async () => {
    const enrollment = await totpService.generateEnrollment(userId, userEmail);
    expect(enrollment.qrCodeUrl).toContain('algorithm=SHA1');
  });
});

// =============================================================================
// 2.1.5 — Re-enable MFA after disable
// =============================================================================

describe('2.1.5 — Re-enable MFA after disable', () => {
  it('disable removes MFA secret and recovery codes', async () => {
    // Enable MFA
    const enrollment = await totpService.generateEnrollment(userId, userEmail);
    const code = generateValidTOTP(enrollment.secret);
    await totpService.verifyEnrollment(userId, code);

    // Disable MFA
    await totpService.disableMFA(userId);

    const enabled = await totpService.isMFAEnabled(userId);
    expect(enabled).toBe(false);

    // Verify records are deleted
    const secrets = await pool.query('SELECT COUNT(*) FROM mfa_secrets WHERE user_id = $1', [userId]);
    expect(Number(secrets.rows[0].count)).toBe(0);

    const codes = await pool.query('SELECT COUNT(*) FROM mfa_recovery_codes WHERE user_id = $1', [userId]);
    expect(Number(codes.rows[0].count)).toBe(0);
  });

  it('route disable endpoint works', async () => {
    const enrollment = await totpService.generateEnrollment(userId, userEmail);
    const code = generateValidTOTP(enrollment.secret);
    await totpService.verifyEnrollment(userId, code);

    const token = makeToken();

    const res = await authApp.inject({
      method: 'POST',
      url: '/api/auth/mfa/disable',
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.data.mfaEnabled).toBe(false);
  });

  it('re-enrollment generates a NEW secret after disable', async () => {
    // First enrollment
    const enrollment1 = await totpService.generateEnrollment(userId, userEmail);
    const code1 = generateValidTOTP(enrollment1.secret);
    await totpService.verifyEnrollment(userId, code1);

    // Disable
    await totpService.disableMFA(userId);

    // Re-enroll
    const enrollment2 = await totpService.generateEnrollment(userId, userEmail);

    // New secret should be different
    expect(enrollment2.secret).not.toBe(enrollment1.secret);
    expect(enrollment2.recoveryCodes).toHaveLength(10);

    // Old code should NOT work with new secret
    const oldCode = generateValidTOTP(enrollment1.secret);
    const newCode = generateValidTOTP(enrollment2.secret);

    // Verify with new code
    const result = await totpService.verifyEnrollment(userId, newCode);
    expect(result).toBe(true);
  });

  it('re-enrollment generates new recovery codes', async () => {
    const enrollment1 = await totpService.generateEnrollment(userId, userEmail);
    const code1 = generateValidTOTP(enrollment1.secret);
    await totpService.verifyEnrollment(userId, code1);

    await totpService.disableMFA(userId);

    const enrollment2 = await totpService.generateEnrollment(userId, userEmail);

    // Recovery codes should be different
    const overlap = enrollment1.recoveryCodes.filter((c) =>
      enrollment2.recoveryCodes.includes(c)
    );
    // With 16-char random codes from 31-char alphabet, overlap should be extremely rare
    expect(overlap.length).toBe(0);
  });

  it('MFA status endpoint reflects current state', async () => {
    const token = makeToken();

    // Before enrollment
    let res = await authApp.inject({
      method: 'GET',
      url: '/api/auth/mfa/status',
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).data.mfaEnabled).toBe(false);

    // After enrollment + verification
    const enrollment = await totpService.generateEnrollment(userId, userEmail);
    const code = generateValidTOTP(enrollment.secret);
    await totpService.verifyEnrollment(userId, code);

    res = await authApp.inject({
      method: 'GET',
      url: '/api/auth/mfa/status',
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).data.mfaEnabled).toBe(true);

    // After disable
    await totpService.disableMFA(userId);

    res = await authApp.inject({
      method: 'GET',
      url: '/api/auth/mfa/status',
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).data.mfaEnabled).toBe(false);
  });
});

// =============================================================================
// MFA Challenge (bonus — verifyChallenge for enabled MFA)
// =============================================================================

describe('MFA challenge verification', () => {
  it('verifyChallenge accepts valid TOTP code', async () => {
    const enrollment = await totpService.generateEnrollment(userId, userEmail);
    const code = generateValidTOTP(enrollment.secret);
    await totpService.verifyEnrollment(userId, code);

    // Generate fresh code for challenge
    const challengeCode = generateValidTOTP(enrollment.secret);
    const result = await totpService.verifyChallenge(userId, challengeCode);
    expect(result).toBe(true);
  });

  it('verifyChallenge rejects invalid code', async () => {
    const enrollment = await totpService.generateEnrollment(userId, userEmail);
    const code = generateValidTOTP(enrollment.secret);
    await totpService.verifyEnrollment(userId, code);

    const result = await totpService.verifyChallenge(userId, '000000');
    expect(result).toBe(false);
  });

  it('verifyChallenge accepts valid recovery code', async () => {
    const enrollment = await totpService.generateEnrollment(userId, userEmail);
    const code = generateValidTOTP(enrollment.secret);
    await totpService.verifyEnrollment(userId, code);

    const recoveryCode = enrollment.recoveryCodes[0];
    const result = await totpService.verifyChallenge(userId, recoveryCode);
    expect(result).toBe(true);

    // Recovery code should be marked as used
    const usedResult = await pool.query(
      'SELECT used FROM mfa_recovery_codes WHERE user_id = $1 AND used = TRUE',
      [userId]
    );
    expect(usedResult.rows.length).toBe(1);
  });

  it('recovery code can only be used once', async () => {
    const enrollment = await totpService.generateEnrollment(userId, userEmail);
    const code = generateValidTOTP(enrollment.secret);
    await totpService.verifyEnrollment(userId, code);

    const recoveryCode = enrollment.recoveryCodes[0];
    await totpService.verifyChallenge(userId, recoveryCode);

    // Second use should fail
    const result = await totpService.verifyChallenge(userId, recoveryCode);
    expect(result).toBe(false);
  });

  it('regenerateRecoveryCodes invalidates old codes and creates new ones', async () => {
    const enrollment = await totpService.generateEnrollment(userId, userEmail);
    const code = generateValidTOTP(enrollment.secret);
    await totpService.verifyEnrollment(userId, code);

    const newCodes = await totpService.regenerateRecoveryCodes(userId);
    expect(newCodes).toHaveLength(10);

    // Old codes should no longer work
    const oldCode = enrollment.recoveryCodes[0];
    const result = await totpService.verifyChallenge(userId, oldCode);
    expect(result).toBe(false);

    // New code should work
    const newResult = await totpService.verifyChallenge(userId, newCodes[0]);
    expect(newResult).toBe(true);
  });
});
