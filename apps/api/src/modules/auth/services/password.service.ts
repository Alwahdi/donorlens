/**
 * Password Service
 * Handles password hashing, verification, and validation
 */

import bcrypt from 'bcrypt';
import crypto from 'node:crypto';

export interface PasswordRequirements {
  minLength: number;
  requireUppercase: boolean;
  requireLowercase: boolean;
  requireNumbers: boolean;
  requireSpecialChars: boolean;
}

export class PasswordService {
  private readonly SALT_ROUNDS = 12;
  private readonly DEFAULT_REQUIREMENTS: PasswordRequirements = {
    minLength: 8,
    requireUppercase: true,
    requireLowercase: true,
    requireNumbers: true,
    requireSpecialChars: true,
  };

  /**
   * Hash password using bcrypt
   */
  async hashPassword(password: string): Promise<string> {
    return await bcrypt.hash(password, this.SALT_ROUNDS);
  }

  /**
   * Verify password against hash
   */
  async verifyPassword(password: string, hash: string): Promise<boolean> {
    return await bcrypt.compare(password, hash);
  }

  /**
   * Validate password meets requirements
   */
  validatePassword(
    password: string,
    requirements: PasswordRequirements = this.DEFAULT_REQUIREMENTS
  ): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (password.length < requirements.minLength) {
      errors.push(`Password must be at least ${requirements.minLength} characters`);
    }

    if (requirements.requireUppercase && !/[A-Z]/.test(password)) {
      errors.push('Password must contain at least one uppercase letter');
    }

    if (requirements.requireLowercase && !/[a-z]/.test(password)) {
      errors.push('Password must contain at least one lowercase letter');
    }

    if (requirements.requireNumbers && !/[0-9]/.test(password)) {
      errors.push('Password must contain at least one number');
    }

    if (requirements.requireSpecialChars && !/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
      errors.push('Password must contain at least one special character');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Check if password is commonly used (basic check)
   */
  isCommonPassword(password: string): boolean {
    const commonPasswords = [
      'password',
      '12345678',
      'qwerty',
      'abc123',
      'password123',
      'admin',
      'letmein',
      'welcome',
      'monkey',
      '1234567890',
    ];

    return commonPasswords.includes(password.toLowerCase());
  }

  /**
   * Generate strong random password
   */
  generateRandomPassword(length: number = 16): string {
    const randomIndex = (max: number): number => {
      const array = new Uint32Array(1);
      crypto.getRandomValues(array);
      return array[0] % max;
    };

    const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const lowercase = 'abcdefghijklmnopqrstuvwxyz';
    const numbers = '0123456789';
    const special = '!@#$%^&*()';
    const all = uppercase + lowercase + numbers + special;

    const chars: string[] = [];

    // Ensure at least one of each required type
    chars.push(uppercase[randomIndex(uppercase.length)]);
    chars.push(lowercase[randomIndex(lowercase.length)]);
    chars.push(numbers[randomIndex(numbers.length)]);
    chars.push(special[randomIndex(special.length)]);

    // Fill remaining with random characters
    for (let i = chars.length; i < length; i++) {
      chars.push(all[randomIndex(all.length)]);
    }

    // Fisher-Yates shuffle
    for (let i = chars.length - 1; i > 0; i--) {
      const j = randomIndex(i + 1);
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }

    return chars.join('');
  }
}
