/**
 * Integration Test: MFA Enrollment and Challenge
 *
 * Tests the complete MFA (Multi-Factor Authentication) flow:
 * 1. User enrolls in MFA
 * 2. Scans QR code and gets recovery codes
 * 3. Verifies TOTP code to enable MFA
 * 4. Logs in with MFA challenge
 * 5. Uses recovery code as fallback
 * 6. Regenerates recovery codes
 * 7. Disables MFA
 *
 * Run with: pnpm test test/integration/mfa-flow.test.ts
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import speakeasy from 'speakeasy';
import { pool } from '../../src/infrastructure/database/client.js';
import { seedOrganization, seedUser, truncateAllTables } from '../helpers/database.helper.js';
import { dbClient } from '../../src/infrastructure/database/client-adapter.js';
import { createTOTPService } from '../../src/modules/auth/mfa/totp.service.js';

describe('Integration: MFA Enrollment and Challenge', () => {
  let totpService: ReturnType<typeof createTOTPService>;
  let orgId: string;
  let userId: string;
  let userEmail: string;

  beforeEach(async () => {
    await truncateAllTables();

    totpService = createTOTPService(dbClient, { appName: 'DonorLens Test' });

    const org = await seedOrganization();
    orgId = org.id;

    const user = await seedUser(orgId, {
      email: `test-${Date.now()}@example.com`,
      name: 'MFA Test User',
    });
    userId = user.id;
    userEmail = user.email;
  });

  afterEach(async () => {
    await truncateAllTables();
  });

  // ===========================================================================
  // Test 1: MFA Enrollment
  // ===========================================================================

  describe('MFA Enrollment', () => {
    it('should generate enrollment with secret, QR code, and recovery codes', async () => {
      const enrollment = await totpService.generateEnrollment(userId, userEmail);

      // Verify enrollment data structure
      expect(enrollment.secret).toBeTruthy();
      expect(enrollment.secret).toHaveLength(32); // Base32 secret
      expect(enrollment.qrCodeUrl).toContain('otpauth://totp/');
      expect(enrollment.qrCodeUrl).toContain(userEmail);
      expect(enrollment.qrCodeUrl).toContain('DonorLens%20Test');
      expect(enrollment.qrCodeDataUrl).toContain('data:image/png;base64,');
      expect(enrollment.recoveryCodes).toHaveLength(10);
      expect(enrollment.recoveryCodes[0]).toHaveLength(16);
    });

    it('should store MFA secret in database (not enabled yet)', async () => {
      await totpService.generateEnrollment(userId, userEmail);

      const result = await pool.query('SELECT * FROM mfa_secrets WHERE user_id = $1', [userId]);

      expect(result.rows).toHaveLength(1);
      expect(result.rows[0].user_id).toBe(userId);
      expect(result.rows[0].enabled).toBe(false); // Not enabled until verified
      expect(result.rows[0].verified_at).toBeNull();
    });

    it('should throw error if MFA already enabled', async () => {
      const enrollment = await totpService.generateEnrollment(userId, userEmail);
      const code = speakeasy.totp({
        secret: enrollment.secret,
        encoding: 'base32',
      });

      await totpService.verifyEnrollment(userId, code);

      // Try to enroll again
      await expect(totpService.generateEnrollment(userId, userEmail)).rejects.toThrow(
        'MFA is already enabled'
      );
    });

    it('should allow re-enrollment if not yet verified', async () => {
      await totpService.generateEnrollment(userId, userEmail);
      const enrollment2 = await totpService.generateEnrollment(userId, userEmail);

      expect(enrollment2.secret).toBeTruthy();
    });
  });

  // ===========================================================================
  // Test 2: Verify Enrollment
  // ===========================================================================

  describe('Verify Enrollment', () => {
    it('should verify TOTP code and enable MFA', async () => {
      const enrollment = await totpService.generateEnrollment(userId, userEmail);

      const code = speakeasy.totp({
        secret: enrollment.secret,
        encoding: 'base32',
      });

      const isValid = await totpService.verifyEnrollment(userId, code);

      expect(isValid).toBe(true);

      // Verify MFA is now enabled in database
      const result = await pool.query(
        'SELECT enabled, verified_at FROM mfa_secrets WHERE user_id = $1',
        [userId]
      );

      expect(result.rows[0].enabled).toBe(true);
      expect(result.rows[0].verified_at).toBeTruthy();
    });

    it('should reject invalid TOTP code', async () => {
      await totpService.generateEnrollment(userId, userEmail);

      const isValid = await totpService.verifyEnrollment(userId, '000000');

      expect(isValid).toBe(false);

      // Verify MFA is still disabled
      const result = await pool.query('SELECT enabled FROM mfa_secrets WHERE user_id = $1', [
        userId,
      ]);

      expect(result.rows[0].enabled).toBe(false);
    });

    it('should throw error if enrollment not found', async () => {
      await expect(
        totpService.verifyEnrollment('00000000-0000-0000-0000-000000000000', '123456')
      ).rejects.toThrow('MFA enrollment not found');
    });

    it('should throw error if already enabled', async () => {
      const enrollment = await totpService.generateEnrollment(userId, userEmail);
      const code = speakeasy.totp({
        secret: enrollment.secret,
        encoding: 'base32',
      });

      await totpService.verifyEnrollment(userId, code);

      // Try to verify again
      await expect(totpService.verifyEnrollment(userId, code)).rejects.toThrow(
        'MFA is already enabled'
      );
    });
  });

  // ===========================================================================
  // Test 3: Challenge Verification
  // ===========================================================================

  describe('Challenge Verification', () => {
    it('should verify valid TOTP code during login', async () => {
      const enrollment = await totpService.generateEnrollment(userId, userEmail);
      const enrollCode = speakeasy.totp({
        secret: enrollment.secret,
        encoding: 'base32',
      });

      await totpService.verifyEnrollment(userId, enrollCode);

      // Generate new code for challenge
      const challengeCode = speakeasy.totp({
        secret: enrollment.secret,
        encoding: 'base32',
      });

      const isValid = await totpService.verifyChallenge(userId, challengeCode);

      expect(isValid).toBe(true);

      // Verify last_used_at was updated
      const result = await pool.query('SELECT last_used_at FROM mfa_secrets WHERE user_id = $1', [
        userId,
      ]);

      expect(result.rows[0].last_used_at).toBeTruthy();
    });

    it('should reject invalid TOTP code', async () => {
      const enrollment = await totpService.generateEnrollment(userId, userEmail);
      const code = speakeasy.totp({
        secret: enrollment.secret,
        encoding: 'base32',
      });

      await totpService.verifyEnrollment(userId, code);

      const isValid = await totpService.verifyChallenge(userId, '999999');

      expect(isValid).toBe(false);
    });

    it('should throw error if MFA not enabled', async () => {
      await expect(totpService.verifyChallenge(userId, '123456')).rejects.toThrow(
        'MFA is not enabled'
      );
    });
  });

  // ===========================================================================
  // Test 4: Recovery Codes
  // ===========================================================================

  describe('Recovery Codes', () => {
    it('should verify valid recovery code', async () => {
      const enrollment = await totpService.generateEnrollment(userId, userEmail);
      const code = speakeasy.totp({
        secret: enrollment.secret,
        encoding: 'base32',
      });

      await totpService.verifyEnrollment(userId, code);

      const recoveryCode = enrollment.recoveryCodes[0];
      const isValid = await totpService.verifyChallenge(userId, recoveryCode);

      expect(isValid).toBe(true);
    });

    it('should reject already-used recovery code', async () => {
      const enrollment = await totpService.generateEnrollment(userId, userEmail);
      const code = speakeasy.totp({
        secret: enrollment.secret,
        encoding: 'base32',
      });

      await totpService.verifyEnrollment(userId, code);

      const recoveryCode = enrollment.recoveryCodes[0];
      await totpService.verifyChallenge(userId, recoveryCode);

      // Try to use same code again
      const isValid = await totpService.verifyChallenge(userId, recoveryCode);

      expect(isValid).toBe(false);
    });

    it('should reject invalid recovery code', async () => {
      const enrollment = await totpService.generateEnrollment(userId, userEmail);
      const code = speakeasy.totp({
        secret: enrollment.secret,
        encoding: 'base32',
      });

      await totpService.verifyEnrollment(userId, code);

      const isValid = await totpService.verifyChallenge(userId, 'INVALIDCODE12345');

      expect(isValid).toBe(false);
    });
  });

  // ===========================================================================
  // Test 5: Regenerate Recovery Codes
  // ===========================================================================

  describe('Regenerate Recovery Codes', () => {
    it('should regenerate new recovery codes', async () => {
      const enrollment = await totpService.generateEnrollment(userId, userEmail);
      const code = speakeasy.totp({
        secret: enrollment.secret,
        encoding: 'base32',
      });

      await totpService.verifyEnrollment(userId, code);

      const originalCodes = enrollment.recoveryCodes;
      const newCodes = await totpService.regenerateRecoveryCodes(userId);

      expect(newCodes).toHaveLength(10);
      expect(newCodes[0]).not.toBe(originalCodes[0]);

      // Old codes should no longer work
      const isValid = await totpService.verifyChallenge(userId, originalCodes[0]);
      expect(isValid).toBe(false);

      // New codes should work
      const isValidNew = await totpService.verifyChallenge(userId, newCodes[0]);
      expect(isValidNew).toBe(true);
    });

    it('should throw error if MFA not enabled', async () => {
      await expect(totpService.regenerateRecoveryCodes(userId)).rejects.toThrow(
        'MFA is not enabled'
      );
    });
  });

  // ===========================================================================
  // Test 6: Disable MFA
  // ===========================================================================

  describe('Disable MFA', () => {
    it('should disable MFA and delete secrets', async () => {
      const enrollment = await totpService.generateEnrollment(userId, userEmail);
      const code = speakeasy.totp({
        secret: enrollment.secret,
        encoding: 'base32',
      });

      await totpService.verifyEnrollment(userId, code);

      let isEnabled = await totpService.isMFAEnabled(userId);
      expect(isEnabled).toBe(true);

      await totpService.disableMFA(userId);

      isEnabled = await totpService.isMFAEnabled(userId);
      expect(isEnabled).toBe(false);

      // Verify secrets deleted
      const secretResult = await pool.query('SELECT * FROM mfa_secrets WHERE user_id = $1', [
        userId,
      ]);
      expect(secretResult.rows).toHaveLength(0);

      // Verify recovery codes deleted
      const codesResult = await pool.query('SELECT * FROM mfa_recovery_codes WHERE user_id = $1', [
        userId,
      ]);
      expect(codesResult.rows).toHaveLength(0);
    });

    it('should throw error if MFA not enabled', async () => {
      await expect(totpService.disableMFA(userId)).rejects.toThrow('MFA is not enabled');
    });
  });

  // ===========================================================================
  // Test 7: MFA Status Check
  // ===========================================================================

  describe('MFA Status Check', () => {
    it('should return false if MFA not enrolled', async () => {
      const isEnabled = await totpService.isMFAEnabled(userId);
      expect(isEnabled).toBe(false);
    });

    it('should return false if enrolled but not verified', async () => {
      await totpService.generateEnrollment(userId, userEmail);

      const isEnabled = await totpService.isMFAEnabled(userId);
      expect(isEnabled).toBe(false);
    });

    it('should return true if MFA enabled', async () => {
      const enrollment = await totpService.generateEnrollment(userId, userEmail);
      const code = speakeasy.totp({
        secret: enrollment.secret,
        encoding: 'base32',
      });

      await totpService.verifyEnrollment(userId, code);

      const isEnabled = await totpService.isMFAEnabled(userId);
      expect(isEnabled).toBe(true);
    });
  });
});
