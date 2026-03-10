import { describe, it, expect } from 'vitest';
import { scrub, rehydrate, scrubContext, createStreamRehydrator } from '../pii-scrubber.js';

describe('PII Scrubber', () => {
  // ── Email ──────────────────────────────────────────────────────────────────

  describe('emails', () => {
    it('scrubs a simple email', () => {
      const { scrubbed, map } = scrub('Contact alice@example.com for details');
      expect(scrubbed).toBe('Contact [EMAIL_1] for details');
      expect(map.get('[EMAIL_1]')).toBe('alice@example.com');
    });

    it('scrubs multiple emails with unique indices', () => {
      const { scrubbed } = scrub('alice@a.com and bob@b.com');
      expect(scrubbed).toBe('[EMAIL_1] and [EMAIL_2]');
    });

    it('does not match URLs without @ symbol', () => {
      const { scrubbed } = scrub('Visit https://example.com');
      expect(scrubbed).toBe('Visit https://example.com');
    });
  });

  // ── Phone ──────────────────────────────────────────────────────────────────

  describe('phone numbers', () => {
    it('scrubs (555) 123-4567 format', () => {
      const { scrubbed } = scrub('Call (555) 123-4567 now');
      expect(scrubbed).toBe('Call [PHONE_1] now');
    });

    it('scrubs 555-123-4567 format', () => {
      const { scrubbed } = scrub('Call 555-123-4567 now');
      expect(scrubbed).toBe('Call [PHONE_1] now');
    });

    it('scrubs +1 format', () => {
      const { scrubbed } = scrub('Call +1 555 123 4567');
      expect(scrubbed).toContain('[PHONE_1]');
    });

    it('scrubs 555.123.4567 format', () => {
      const { scrubbed } = scrub('Call 555.123.4567');
      expect(scrubbed).toBe('Call [PHONE_1]');
    });
  });

  // ── SSN ────────────────────────────────────────────────────────────────────

  describe('SSN', () => {
    it('scrubs 123-45-6789 format', () => {
      const { scrubbed, map } = scrub('SSN: 123-45-6789');
      expect(scrubbed).toBe('SSN: [SSN_1]');
      expect(map.get('[SSN_1]')).toBe('123-45-6789');
    });

    it('scrubs space-separated format', () => {
      const { scrubbed } = scrub('SSN: 123 45 6789');
      expect(scrubbed).toBe('SSN: [SSN_1]');
    });
  });

  // ── EIN ────────────────────────────────────────────────────────────────────

  describe('EIN', () => {
    it('scrubs 12-3456789 format', () => {
      const { scrubbed, map } = scrub('EIN: 12-3456789');
      expect(scrubbed).toBe('EIN: [EIN_1]');
      expect(map.get('[EIN_1]')).toBe('12-3456789');
    });
  });

  // ── Credit Card ────────────────────────────────────────────────────────────

  describe('credit cards', () => {
    it('scrubs a valid Visa number', () => {
      const { scrubbed } = scrub('Card: 4111 1111 1111 1111');
      expect(scrubbed).toBe('Card: [CARD_1]');
    });

    it('does not scrub a number that fails Luhn', () => {
      const { scrubbed } = scrub('Not a card: 1234 5678 9012 3456');
      // Should not be replaced (fails Luhn)
      expect(scrubbed).not.toContain('[CARD_');
    });
  });

  // ── Address ────────────────────────────────────────────────────────────────

  describe('street addresses', () => {
    it('scrubs a basic street address', () => {
      const { scrubbed } = scrub('Office at 123 Main Street');
      expect(scrubbed).toBe('Office at [ADDRESS_1]');
    });

    it('scrubs address with apartment', () => {
      const { scrubbed } = scrub('Lives at 456 Oak Ave, Apt 2B');
      expect(scrubbed).toContain('[ADDRESS_1]');
      expect(scrubbed).not.toContain('456 Oak');
    });

    it('scrubs various street types', () => {
      expect(scrub('100 Elm Blvd').scrubbed).toContain('[ADDRESS_1]');
      expect(scrub('200 Pine Drive').scrubbed).toContain('[ADDRESS_1]');
      expect(scrub('300 Cedar Lane').scrubbed).toContain('[ADDRESS_1]');
    });
  });

  // ── No PII (false positive prevention) ─────────────────────────────────────

  describe('non-PII passthrough', () => {
    it('does not scrub dollar amounts', () => {
      const { scrubbed } = scrub('Donated $5,000.00 last year');
      expect(scrubbed).toBe('Donated $5,000.00 last year');
    });

    it('does not scrub dates', () => {
      const { scrubbed } = scrub('Date: 2024-01-15');
      expect(scrubbed).toBe('Date: 2024-01-15');
    });

    it('does not scrub UUIDs', () => {
      const uuid = '550e8400-e29b-41d4-a716-446655440000';
      const { scrubbed } = scrub(`ID: ${uuid}`);
      expect(scrubbed).toContain(uuid);
    });

    it('does not scrub plain text', () => {
      const text = 'This is a campaign for raising awareness about climate change.';
      const { scrubbed } = scrub(text);
      expect(scrubbed).toBe(text);
    });

    it('does not scrub short numbers', () => {
      const { scrubbed } = scrub('We have 42 donors and 15 campaigns');
      expect(scrubbed).toBe('We have 42 donors and 15 campaigns');
    });
  });

  // ── Round-trip ─────────────────────────────────────────────────────────────

  describe('round-trip (scrub then rehydrate)', () => {
    it('restores original text for emails', () => {
      const original = 'Contact alice@example.com for info';
      const { scrubbed, map } = scrub(original);
      expect(rehydrate(scrubbed, map)).toBe(original);
    });

    it('restores original text with mixed PII', () => {
      const original = 'Call alice@test.com at 555-123-4567, SSN: 123-45-6789';
      const { scrubbed, map } = scrub(original);
      expect(rehydrate(scrubbed, map)).toBe(original);
    });

    it('handles text with no PII', () => {
      const original = 'No sensitive data here';
      const { scrubbed, map } = scrub(original);
      expect(scrubbed).toBe(original);
      expect(map.size).toBe(0);
      expect(rehydrate(scrubbed, map)).toBe(original);
    });
  });

  // ── Deep Object Scrubbing ──────────────────────────────────────────────────

  describe('scrubContext', () => {
    it('scrubs strings in a flat object', () => {
      const { scrubbed, map } = scrubContext({
        name: 'Alice',
        email: 'alice@example.com',
        age: 30,
      });
      expect(scrubbed.name).toBe('Alice');
      expect(scrubbed.email).toBe('[EMAIL_1]');
      expect(scrubbed.age).toBe(30);
      expect(map.get('[EMAIL_1]')).toBe('alice@example.com');
    });

    it('scrubs nested objects', () => {
      const { scrubbed } = scrubContext({
        donor: { email: 'bob@test.com', phone: '555-123-4567' },
      });
      const donor = scrubbed.donor as Record<string, unknown>;
      expect(donor.email).toBe('[EMAIL_1]');
      expect(donor.phone).toBe('[PHONE_1]');
    });

    it('scrubs arrays', () => {
      const { scrubbed } = scrubContext({
        emails: ['a@a.com', 'b@b.com'],
      });
      expect(scrubbed.emails).toEqual(['[EMAIL_1]', '[EMAIL_2]']);
    });

    it('preserves non-string values', () => {
      const { scrubbed } = scrubContext({
        count: 42,
        active: true,
        data: null,
      });
      expect(scrubbed).toEqual({ count: 42, active: true, data: null });
    });

    it('global indices are unique across fields', () => {
      const { scrubbed, map } = scrubContext({
        primary: 'alice@a.com',
        secondary: 'bob@b.com',
      });
      expect(scrubbed.primary).toBe('[EMAIL_1]');
      expect(scrubbed.secondary).toBe('[EMAIL_2]');
      expect(map.size).toBe(2);
    });
  });

  // ── Idempotency ────────────────────────────────────────────────────────────

  describe('idempotency', () => {
    it('produces the same output for the same input', () => {
      const text = 'alice@test.com and 555-123-4567';
      const r1 = scrub(text);
      const r2 = scrub(text);
      expect(r1.scrubbed).toBe(r2.scrubbed);
    });
  });

  // ── Stream Rehydrator ──────────────────────────────────────────────────────

  describe('createStreamRehydrator', () => {
    it('rehydrates complete placeholders in a single chunk', () => {
      const map = new Map([['[EMAIL_1]', 'alice@test.com']]);
      const rh = createStreamRehydrator(map);
      expect(rh.push('Hello [EMAIL_1]!')).toBe('Hello alice@test.com!');
    });

    it('handles placeholders split across chunks', () => {
      const map = new Map([['[EMAIL_1]', 'alice@test.com']]);
      const rh = createStreamRehydrator(map);

      const out1 = rh.push('Hello [EMA');
      const out2 = rh.push('IL_1] world');

      // First push may buffer the partial placeholder
      // Combined output should have the rehydrated value
      const combined = out1 + out2;
      expect(combined).toContain('alice@test.com');
      expect(combined).toContain('Hello');
    });

    it('flushes remaining buffer', () => {
      const map = new Map([['[EMAIL_1]', 'alice@test.com']]);
      const rh = createStreamRehydrator(map);
      rh.push('trailing [EM');
      const flushed = rh.flush();
      expect(flushed).toContain('[EM'); // partial placeholder can't be resolved
    });

    it('passes through text without placeholders', () => {
      const map = new Map<string, string>();
      const rh = createStreamRehydrator(map);
      expect(rh.push('plain text')).toBe('plain text');
    });
  });
});
