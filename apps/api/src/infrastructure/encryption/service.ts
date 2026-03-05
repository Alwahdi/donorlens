/**
 * Encryption Service
 *
 * Encrypt/decrypt sensitive data (PII, payment info) at rest.
 *
 * Uses AES-256-GCM (authenticated encryption).
 */

import crypto from 'crypto';
import { env } from '../env.js';
import { logger } from '../observability/logger.js';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;
const KEY_LENGTH = 32;

export class EncryptionService {
  private key: Buffer;

  constructor(encryptionKey?: string) {
    const keyHex = encryptionKey || env.ENCRYPTION_KEY;

    if (!keyHex) {
      if (process.env.NODE_ENV === 'test') {
        this.key = Buffer.alloc(KEY_LENGTH, 0);
      } else {
        throw new Error('ENCRYPTION_KEY environment variable is required');
      }
    } else {
      this.key = Buffer.from(keyHex, 'hex');

      if (this.key.length !== KEY_LENGTH) {
        throw new Error(
          `Encryption key must be ${KEY_LENGTH} bytes (${KEY_LENGTH * 2} hex characters)`
        );
      }
    }
  }

  /**
   * Encrypt text
   *
   * Returns: iv:encrypted:authTag (all hex-encoded)
   */
  encrypt(plaintext: string): string {
    if (!plaintext) {
      return '';
    }

    try {
      // Generate random IV
      const iv = crypto.randomBytes(IV_LENGTH);

      // Create cipher
      const cipher = crypto.createCipheriv(ALGORITHM, this.key, iv);

      // Encrypt
      const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);

      // Get auth tag
      const authTag = cipher.getAuthTag();

      // Return iv:encrypted:authTag (all hex-encoded)
      return `${iv.toString('hex')}:${encrypted.toString('hex')}:${authTag.toString('hex')}`;
    } catch (error) {
      logger.error({ error }, 'Encryption failed');
      throw new Error('Encryption failed');
    }
  }

  /**
   * Decrypt text
   */
  decrypt(ciphertext: string): string {
    if (!ciphertext) {
      return '';
    }

    try {
      // Parse iv:encrypted:authTag
      const parts = ciphertext.split(':');
      if (parts.length !== 3) {
        throw new Error('Invalid ciphertext format');
      }

      const [ivHex, encryptedHex, authTagHex] = parts;

      const iv = Buffer.from(ivHex, 'hex');
      const encrypted = Buffer.from(encryptedHex, 'hex');
      const authTag = Buffer.from(authTagHex, 'hex');

      // Create decipher
      const decipher = crypto.createDecipheriv(ALGORITHM, this.key, iv);
      decipher.setAuthTag(authTag);

      // Decrypt
      const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);

      return decrypted.toString('utf8');
    } catch (error) {
      logger.error({ error }, 'Decryption failed');
      throw new Error('Decryption failed');
    }
  }

  /**
   * Hash text (one-way, for comparison)
   *
   * Uses SHA-256.
   */
  hash(text: string): string {
    return crypto.createHash('sha256').update(text).digest('hex');
  }

  /**
   * Generate encryption key (for setup)
   */
  static generateKey(): string {
    return crypto.randomBytes(KEY_LENGTH).toString('hex');
  }
}

// Singleton export
export const encryption = new EncryptionService();

/**
 * Helper: Encrypt object fields
 *
 * Usage:
 *   const encrypted = encryptFields(contact, ['ssn', 'taxId']);
 */
export function encryptFields<T extends Record<string, any>>(obj: T, fields: Array<keyof T>): T {
  const result = { ...obj };

  for (const field of fields) {
    if (result[field]) {
      result[field] = encryption.encrypt(String(result[field])) as any;
    }
  }

  return result;
}

/**
 * Helper: Decrypt object fields
 */
export function decryptFields<T extends Record<string, any>>(obj: T, fields: Array<keyof T>): T {
  const result = { ...obj };

  for (const field of fields) {
    if (result[field]) {
      try {
        result[field] = encryption.decrypt(String(result[field])) as any;
      } catch {
        // If decryption fails, leave as is (might be already decrypted or corrupted)
        logger.warn({ field }, 'Failed to decrypt field');
      }
    }
  }

  return result;
}
