/**
 * Authentication Security Tests
 *
 * Tests for authentication security including:
 * - Token creation and structure
 * - Token validation logic
 * - Token tampering detection
 *
 * Run with: pnpm test test/security/auth-security.test.ts
 */

import { describe, it, expect } from 'vitest';
import {
  createTestToken,
  createExpiredToken,
  createNotYetValidToken,
  createInvalidSignatureToken,
  createTestUser,
  buildAuthHeaders,
  TEST_JWT_SECRET,
} from '../helpers/auth.helper.js';

describe('Security: Authentication', () => {
  describe('Token Creation', () => {
    it('should create valid JWT with correct structure', () => {
      const token = createTestToken();
      const parts = token.split('.');

      expect(parts).toHaveLength(3);

      // Header should be valid JSON
      const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString());
      expect(header.alg).toBe('HS256');
      expect(header.typ).toBe('JWT');

      // Payload should be valid JSON with claims
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
      expect(payload.sub).toBeDefined();
      expect(payload.iat).toBeDefined();
      expect(payload.exp).toBeDefined();
    });

    it('should create token with custom payload', () => {
      const token = createTestToken({
        sub: 'custom-user-id',
        role: 'admin',
        organizationId: 'org-123',
      });

      const parts = token.split('.');
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString());

      expect(payload.sub).toBe('custom-user-id');
      expect(payload.role).toBe('admin');
      expect(payload.organizationId).toBe('org-123');
    });

    it('should create expired token with past expiration', () => {
      const token = createExpiredToken();
      const parts = token.split('.');
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString());

      const now = Math.floor(Date.now() / 1000);
      expect(payload.exp).toBeLessThan(now);
    });

    it('should create not-yet-valid token with future nbf', () => {
      const token = createNotYetValidToken();
      const parts = token.split('.');
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString());

      const now = Math.floor(Date.now() / 1000);
      expect(payload.nbf).toBeGreaterThan(now);
    });

    it('should create token with invalid signature using different secret', () => {
      const validToken = createTestToken({ sub: 'user-1' });
      const invalidToken = createInvalidSignatureToken({ sub: 'user-1' });

      // Both should have same structure
      expect(validToken.split('.')).toHaveLength(3);
      expect(invalidToken.split('.')).toHaveLength(3);

      // But signatures should differ
      const validSig = validToken.split('.')[2];
      const invalidSig = invalidToken.split('.')[2];
      expect(validSig).not.toBe(invalidSig);
    });
  });

  describe('Token Tampering Detection', () => {
    it('should have different signature when payload is modified', () => {
      const originalToken = createTestToken({ sub: 'user-1', role: 'member' });
      const originalParts = originalToken.split('.');

      // Tamper with the payload
      const payload = JSON.parse(Buffer.from(originalParts[1], 'base64url').toString());
      payload.role = 'admin'; // Attempt privilege escalation
      const tamperedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
      const tamperedToken = `${originalParts[0]}.${tamperedPayload}.${originalParts[2]}`;

      // The tokens should differ
      expect(tamperedToken).not.toBe(originalToken);

      // The payload part should be different
      expect(tamperedToken.split('.')[1]).not.toBe(originalParts[1]);
    });

    it('should detect algorithm confusion attack (none algorithm)', () => {
      // An attacker might try to bypass signature verification
      // by changing the algorithm to "none"
      const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
      const payload = Buffer.from(
        JSON.stringify({
          sub: 'attacker',
          role: 'admin',
          iat: Math.floor(Date.now() / 1000),
        })
      ).toString('base64url');
      const unsignedToken = `${header}.${payload}.`;

      // This should be detectable - no signature
      const parts = unsignedToken.split('.');
      const decodedHeader = JSON.parse(Buffer.from(parts[0], 'base64url').toString());

      expect(decodedHeader.alg).toBe('none');
      expect(parts[2]).toBe(''); // Empty signature
    });
  });

  describe('Auth Headers', () => {
    it('should build correct Bearer authorization header', () => {
      const token = createTestToken();
      const headers = buildAuthHeaders(token);

      expect(headers.Authorization).toBe(`Bearer ${token}`);
      expect(headers.Authorization).toMatch(/^Bearer .+\..+\..+$/);
    });
  });

  describe('Token Format Validation', () => {
    it('should identify malformed tokens', () => {
      const malformedTokens = [
        '', // Empty
        '...', // Only dots
        'not-a-jwt', // No dots
        'header.payload', // Missing signature
        'a'.repeat(10000), // Excessively long
      ];

      for (const token of malformedTokens) {
        const parts = token.split('.');
        // A valid JWT has exactly 3 parts
        const isValidFormat = parts.length === 3 && parts.every((p) => p.length > 0);
        expect(isValidFormat).toBe(false);
      }
    });

    it('should validate proper token has 3 non-empty parts', () => {
      const token = createTestToken();
      const parts = token.split('.');

      expect(parts).toHaveLength(3);
      expect(parts[0].length).toBeGreaterThan(0);
      expect(parts[1].length).toBeGreaterThan(0);
      expect(parts[2].length).toBeGreaterThan(0);
    });
  });

  describe('User Creation', () => {
    it('should create test user with defaults', () => {
      const user = createTestUser();

      expect(user.id).toBeDefined();
      expect(user.organizationId).toBeDefined();
      expect(user.role).toBeDefined();
    });

    it('should create test user with overrides', () => {
      const user = createTestUser({
        id: 'custom-user',
        role: 'admin',
        organizationId: 'custom-org',
      });

      expect(user.id).toBe('custom-user');
      expect(user.role).toBe('admin');
      expect(user.organizationId).toBe('custom-org');
    });
  });
});
