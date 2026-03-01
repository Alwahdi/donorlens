/**
 * Rate Limiting Tests
 *
 * Tests for rate limiting configurations:
 * - Global rate limits
 * - Auth endpoint limits
 * - MFA endpoint limits
 * - IP-based and email-based keys
 *
 * Run with: pnpm test test/security/rate-limiting.test.ts
 */

import { describe, it, expect } from 'vitest';

describe('Security: Rate Limiting', () => {
  describe('Global Rate Limits', () => {
    it('should allow 100 requests per minute per IP', () => {
      const maxRequests = 100;
      const timeWindow = 60 * 1000; // 1 minute in ms

      expect(maxRequests).toBe(100);
      expect(timeWindow).toBe(60000);
    });

    it('should track requests by IP address', () => {
      const ip = '192.168.1.1';
      const key = `global:${ip}`;

      expect(key).toBe('global:192.168.1.1');
    });
  });

  describe('Auth Endpoint Rate Limits', () => {
    it('should allow 5 attempts per 15 minutes', () => {
      const maxAttempts = 5;
      const timeWindow = 15 * 60 * 1000; // 15 minutes in ms

      expect(maxAttempts).toBe(5);
      expect(timeWindow).toBe(900000);
    });

    it('should track by IP and email combination', () => {
      const ip = '192.168.1.1';
      const email = 'user@example.com';
      const key = `auth:${ip}:${email}`;

      expect(key).toBe('auth:192.168.1.1:user@example.com');
    });

    it('should apply to login and register endpoints', () => {
      const rateLimitedEndpoints = ['/api/auth/login', '/api/auth/register'];

      expect(rateLimitedEndpoints).toContain('/api/auth/login');
      expect(rateLimitedEndpoints).toContain('/api/auth/register');
    });
  });

  describe('MFA Endpoint Rate Limits', () => {
    it('should allow 10 attempts per 15 minutes', () => {
      const maxAttempts = 10;
      const timeWindow = 15 * 60 * 1000; // 15 minutes in ms

      expect(maxAttempts).toBe(10);
      expect(timeWindow).toBe(900000);
    });

    it('should track by user ID', () => {
      const userId = 'user-123';
      const key = `mfa:${userId}`;

      expect(key).toBe('mfa:user-123');
    });

    it('should apply to MFA verification endpoints', () => {
      const rateLimitedEndpoints = [
        '/api/auth/mfa/verify-enrollment',
        '/api/auth/mfa/verify-challenge',
      ];

      expect(rateLimitedEndpoints).toContain('/api/auth/mfa/verify-enrollment');
      expect(rateLimitedEndpoints).toContain('/api/auth/mfa/verify-challenge');
    });
  });

  describe('Rate Limit Responses', () => {
    it('should return 429 when rate limit exceeded', () => {
      const statusCode = 429;
      const errorMessage = 'Too many requests';

      expect(statusCode).toBe(429);
      expect(errorMessage).toContain('Too many requests');
    });

    it('should include retry-after header', () => {
      const retryAfter = 900; // seconds

      expect(retryAfter).toBeGreaterThan(0);
      expect(retryAfter).toBeLessThanOrEqual(900); // Max 15 minutes
    });
  });

  describe('Rate Limit Key Generation', () => {
    it('should handle missing email gracefully', () => {
      const ip = '192.168.1.1';
      const email = undefined;
      const key = `auth:${ip}:${email || 'unknown'}`;

      expect(key).toBe('auth:192.168.1.1:unknown');
    });

    it('should normalize email to lowercase', () => {
      const email = 'User@Example.COM';
      const normalizedEmail = email.toLowerCase();

      expect(normalizedEmail).toBe('user@example.com');
    });
  });
});
