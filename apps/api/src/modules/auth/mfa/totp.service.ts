/**
 * TOTP (Time-based One-Time Password) Service
 *
 * Handles MFA enrollment, verification, and recovery codes.
 */

import crypto from 'crypto';
import * as OTPAuth from 'otpauth';
import QRCode from 'qrcode';
import type { DatabaseConnection } from '../../../infrastructure/database/client-adapter.js';
import { createServiceLogger } from '../../../infrastructure/observability/index.js';
import { NotFoundError, BadRequestError } from '../../../infrastructure/errors/index.js';
import { encryption } from '../../../infrastructure/encryption/service.js';

const logger = createServiceLogger('mfa-totp');

// =============================================================================
// Types
// =============================================================================

interface MFASecret {
  id: string;
  userId: string;
  secret: string;
  algorithm: string;
  digits: number;
  period: number;
  enabled: boolean;
  verifiedAt: Date | null;
  lastUsedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface MFAEnrollmentData {
  secret: string;
  qrCodeUrl: string;
  qrCodeDataUrl: string;
  recoveryCodes: string[];
}

interface RecoveryCode {
  id: string;
  userId: string;
  codeHash: string;
  used: boolean;
  usedAt: Date | null;
  createdAt: Date;
}

// =============================================================================
// TOTP Service
// =============================================================================

export class TOTPService {
  private readonly db: DatabaseConnection;
  private readonly appName: string;

  constructor(db: DatabaseConnection, config: { appName?: string } = {}) {
    this.db = db;
    this.appName = config.appName ?? 'DonorLens';
  }

  // ===========================================================================
  // Enrollment
  // ===========================================================================

  async generateEnrollment(userId: string, userEmail: string): Promise<MFAEnrollmentData> {
    const existing = await this.getMFASecret(userId);
    if (existing && existing.enabled) {
      throw new BadRequestError('MFA is already enabled for this user', 'MFA_ALREADY_ENABLED');
    }

    const otpSecret = new OTPAuth.Secret({ size: 20 });
    const totp = new OTPAuth.TOTP({
      issuer: this.appName,
      label: userEmail,
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
      secret: otpSecret,
    });
    const qrCodeUrl = totp.toString();
    const qrCodeDataUrl = await QRCode.toDataURL(qrCodeUrl);
    const recoveryCodes = this.generateRecoveryCodes(10);
    const base32Secret = otpSecret.base32;

    if (existing) {
      await this.updateMFASecret(userId, {
        secret: base32Secret,
        enabled: false,
        verifiedAt: null,
      });
    } else {
      await this.createMFASecret({
        userId,
        secret: base32Secret,
        algorithm: 'SHA1',
        digits: 6,
        period: 30,
        enabled: false,
      });
    }

    await this.storeRecoveryCodes(userId, recoveryCodes);

    logger.info({ userId, email: userEmail }, 'MFA enrollment generated');

    return {
      secret: base32Secret,
      qrCodeUrl,
      qrCodeDataUrl,
      recoveryCodes,
    };
  }

  async verifyEnrollment(userId: string, code: string): Promise<boolean> {
    const mfaSecret = await this.getMFASecret(userId);
    if (!mfaSecret) {
      throw new NotFoundError('MFA enrollment not found. Please start enrollment first.');
    }

    if (mfaSecret.enabled) {
      throw new BadRequestError('MFA is already enabled', 'MFA_ALREADY_ENABLED');
    }

    const totp = new OTPAuth.TOTP({
      secret: OTPAuth.Secret.fromBase32(mfaSecret.secret),
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
    });
    const delta = totp.validate({ token: code, window: 1 });

    if (delta === null) {
      logger.warn({ userId }, 'Invalid TOTP code during enrollment');
      return false;
    }

    await this.updateMFASecret(userId, {
      enabled: true,
      verifiedAt: new Date(),
      lastUsedAt: new Date(),
    });

    logger.info({ userId }, 'MFA enrollment verified and enabled');
    return true;
  }

  // ===========================================================================
  // Challenge
  // ===========================================================================

  async verifyChallenge(userId: string, code: string): Promise<boolean> {
    const mfaSecret = await this.getMFASecret(userId);
    if (!mfaSecret || !mfaSecret.enabled) {
      throw new NotFoundError('MFA is not enabled for this user');
    }

    const isRecoveryCode = code.length === 16 && /^[A-Z0-9]+$/.test(code);
    if (isRecoveryCode) {
      const recovered = await this.verifyRecoveryCode(userId, code);
      if (recovered) {
        await this.updateLastUsed(userId);
        logger.info({ userId }, 'MFA challenge passed (recovery code)');
        return true;
      }
      return false;
    }

    const totp = new OTPAuth.TOTP({
      secret: OTPAuth.Secret.fromBase32(mfaSecret.secret),
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
    });
    const delta = totp.validate({ token: code, window: 1 });

    if (delta === null) {
      logger.warn({ userId }, 'Invalid TOTP code during challenge');
      return false;
    }

    await this.updateLastUsed(userId);

    logger.info({ userId }, 'MFA challenge passed (TOTP)');
    return true;
  }

  async isMFAEnabled(userId: string): Promise<boolean> {
    const mfaSecret = await this.getMFASecret(userId);
    return mfaSecret?.enabled ?? false;
  }

  // ===========================================================================
  // Disable MFA
  // ===========================================================================

  async disableMFA(userId: string): Promise<void> {
    const mfaSecret = await this.getMFASecret(userId);
    if (!mfaSecret) {
      throw new NotFoundError('MFA is not enabled for this user');
    }

    await this.db.query('DELETE FROM mfa_secrets WHERE user_id = $1', [userId]);
    await this.db.query('DELETE FROM mfa_recovery_codes WHERE user_id = $1', [userId]);

    logger.info({ userId }, 'MFA disabled');
  }

  // ===========================================================================
  // Recovery Codes
  // ===========================================================================

  async regenerateRecoveryCodes(userId: string): Promise<string[]> {
    const mfaSecret = await this.getMFASecret(userId);
    if (!mfaSecret || !mfaSecret.enabled) {
      throw new NotFoundError('MFA is not enabled for this user');
    }

    await this.db.query('DELETE FROM mfa_recovery_codes WHERE user_id = $1', [userId]);

    const recoveryCodes = this.generateRecoveryCodes(10);
    await this.storeRecoveryCodes(userId, recoveryCodes);

    logger.info({ userId }, 'Recovery codes regenerated');
    return recoveryCodes;
  }

  private async verifyRecoveryCode(userId: string, code: string): Promise<boolean> {
    const codeHash = this.hashRecoveryCode(code);

    const result = await this.db.query<RecoveryCode>(
      `SELECT * FROM mfa_recovery_codes
       WHERE user_id = $1 AND code_hash = $2 AND used = FALSE
       LIMIT 1`,
      [userId, codeHash]
    );

    if (result.rows.length === 0) {
      return false;
    }

    const recoveryCode = result.rows[0];

    await this.db.query(
      `UPDATE mfa_recovery_codes
       SET used = TRUE, used_at = NOW()
       WHERE id = $1`,
      [recoveryCode.id]
    );

    logger.info({ userId, codeId: recoveryCode.id }, 'Recovery code used');
    return true;
  }

  // ===========================================================================
  // Private Helpers
  // ===========================================================================

  private async getMFASecret(userId: string): Promise<MFASecret | null> {
    const result = await this.db.query<{
      id: string;
      user_id: string;
      secret: string;
      algorithm: string;
      digits: number;
      period: number;
      enabled: boolean;
      verified_at: Date | null;
      last_used_at: Date | null;
      created_at: Date;
      updated_at: Date;
    }>(`SELECT * FROM mfa_secrets WHERE user_id = $1`, [userId]);

    if (result.rows.length === 0) {
      return null;
    }

    const row = result.rows[0];
    let secret = row.secret;
    try {
      secret = encryption.decrypt(row.secret);
    } catch {
      // Plaintext secret (pre-encryption migration) — use as-is
    }
    return {
      id: row.id,
      userId: row.user_id,
      secret,
      algorithm: row.algorithm,
      digits: row.digits,
      period: row.period,
      enabled: row.enabled,
      verifiedAt: row.verified_at,
      lastUsedAt: row.last_used_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private async createMFASecret(data: {
    userId: string;
    secret: string;
    algorithm: string;
    digits: number;
    period: number;
    enabled: boolean;
  }): Promise<void> {
    await this.db.query(
      `INSERT INTO mfa_secrets (user_id, secret, algorithm, digits, period, enabled)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [data.userId, encryption.encrypt(data.secret), data.algorithm, data.digits, data.period, data.enabled]
    );
  }

  private async updateMFASecret(
    userId: string,
    data: Partial<{
      secret: string;
      enabled: boolean;
      verifiedAt: Date | null;
      lastUsedAt: Date;
    }>
  ): Promise<void> {
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (data.secret !== undefined) {
      updates.push(`secret = $${paramIndex++}`);
      values.push(encryption.encrypt(data.secret));
    }
    if (data.enabled !== undefined) {
      updates.push(`enabled = $${paramIndex++}`);
      values.push(data.enabled);
    }
    if (data.verifiedAt !== undefined) {
      updates.push(`verified_at = $${paramIndex++}`);
      values.push(data.verifiedAt);
    }
    if (data.lastUsedAt !== undefined) {
      updates.push(`last_used_at = $${paramIndex++}`);
      values.push(data.lastUsedAt);
    }

    updates.push(`updated_at = NOW()`);
    values.push(userId);

    await this.db.query(
      `UPDATE mfa_secrets SET ${updates.join(', ')} WHERE user_id = $${paramIndex}`,
      values
    );
  }

  private async updateLastUsed(userId: string): Promise<void> {
    await this.db.query(`UPDATE mfa_secrets SET last_used_at = NOW() WHERE user_id = $1`, [userId]);
  }

  private generateRecoveryCodes(count: number): string[] {
    const codes: string[] = [];
    for (let i = 0; i < count; i++) {
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let code = '';
      for (let j = 0; j < 16; j++) {
        code += chars[crypto.randomInt(chars.length)];
      }
      codes.push(code);
    }
    return codes;
  }

  private async storeRecoveryCodes(userId: string, codes: string[]): Promise<void> {
    await this.db.query('DELETE FROM mfa_recovery_codes WHERE user_id = $1', [userId]);

    for (const code of codes) {
      await this.db.query(
        `INSERT INTO mfa_recovery_codes (user_id, code_hash)
         VALUES ($1, $2)`,
        [userId, this.hashRecoveryCode(code)]
      );
    }
  }

  private hashRecoveryCode(code: string): string {
    return crypto.createHash('sha256').update(code).digest('hex');
  }
}

// =============================================================================
// Factory
// =============================================================================

export function createTOTPService(
  db: DatabaseConnection,
  config?: { appName?: string }
): TOTPService {
  return new TOTPService(db, config);
}
