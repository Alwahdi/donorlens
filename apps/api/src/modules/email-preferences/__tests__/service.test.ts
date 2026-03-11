import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../repository.js', () => ({
  findSuppression: vi.fn(),
  upsertSuppression: vi.fn(),
  listSuppressions: vi.fn(),
  deleteSuppression: vi.fn(),
  findPreferences: vi.fn(),
  upsertPreferences: vi.fn(),
}));

vi.mock('../../../infrastructure/observability/index.js', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import * as repo from '../repository.js';
import {
  isEmailSuppressed,
  suppressEmail,
  listSuppressions,
  removeSuppression,
  getPreferences,
  updatePreferences,
  generatePreferenceToken,
  verifyPreferenceToken,
} from '../service.js';

const mockRepo = repo as unknown as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'org-1';
const EMAIL = 'john@example.com';

describe('email-preferences service', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('isEmailSuppressed', () => {
    it('returns true when suppression exists', async () => {
      mockRepo.findSuppression.mockResolvedValue({ id: 's-1' });
      expect(await isEmailSuppressed(ORG_ID, EMAIL)).toBe(true);
    });

    it('returns false when no suppression', async () => {
      mockRepo.findSuppression.mockResolvedValue(null);
      expect(await isEmailSuppressed(ORG_ID, EMAIL)).toBe(false);
    });
  });

  describe('suppressEmail', () => {
    it('upserts suppression and returns mapped result', async () => {
      const row = {
        id: 's-1',
        organization_id: ORG_ID,
        email: EMAIL,
        reason: 'bounce',
        source: 'sendgrid',
        created_at: '2026-01-01',
      };
      mockRepo.upsertSuppression.mockResolvedValue(row);

      const result = await suppressEmail(ORG_ID, EMAIL, 'bounce', 'sendgrid');
      expect(result.organizationId).toBe(ORG_ID);
      expect(result.email).toBe(EMAIL);
      expect(result.reason).toBe('bounce');
      expect(result.source).toBe('sendgrid');
    });

    it('handles camelCase row', async () => {
      mockRepo.upsertSuppression.mockResolvedValue({
        id: 's-2',
        organizationId: ORG_ID,
        email: EMAIL,
        reason: 'unsubscribe',
        source: null,
        createdAt: '2026-01-01',
      });

      const result = await suppressEmail(ORG_ID, EMAIL, 'unsubscribe', null);
      expect(result.organizationId).toBe(ORG_ID);
    });
  });

  describe('listSuppressions', () => {
    it('maps all rows', async () => {
      mockRepo.listSuppressions.mockResolvedValue([
        {
          id: 's-1',
          organization_id: ORG_ID,
          email: 'a@test.com',
          reason: 'bounce',
          source: null,
          created_at: '2026-01-01',
        },
        {
          id: 's-2',
          organization_id: ORG_ID,
          email: 'b@test.com',
          reason: 'complaint',
          source: 'manual',
          created_at: '2026-01-02',
        },
      ]);

      const result = await listSuppressions(ORG_ID);
      expect(result).toHaveLength(2);
      expect(result[0].email).toBe('a@test.com');
      expect(result[1].reason).toBe('complaint');
    });
  });

  describe('removeSuppression', () => {
    it('returns true when deleted', async () => {
      mockRepo.deleteSuppression.mockResolvedValue(true);
      expect(await removeSuppression(ORG_ID, EMAIL)).toBe(true);
    });

    it('returns false when not found', async () => {
      mockRepo.deleteSuppression.mockResolvedValue(false);
      expect(await removeSuppression(ORG_ID, EMAIL)).toBe(false);
    });
  });

  describe('getPreferences', () => {
    it('returns existing preferences', async () => {
      mockRepo.findPreferences.mockResolvedValue({
        id: 'p-1',
        organization_id: ORG_ID,
        email: EMAIL,
        donation_receipts: true,
        campaign_updates: false,
        event_invites: true,
        newsletters: false,
        frequency: 'daily',
        updated_at: '2026-01-01',
      });

      const result = await getPreferences(ORG_ID, EMAIL);
      expect(result.donationReceipts).toBe(true);
      expect(result.campaignUpdates).toBe(false);
      expect(result.eventInvites).toBe(true);
      expect(result.newsletters).toBe(false);
      expect(result.frequency).toBe('daily');
    });

    it('creates default preferences when none exist', async () => {
      mockRepo.findPreferences.mockResolvedValue(null);
      mockRepo.upsertPreferences.mockResolvedValue({
        id: 'p-2',
        organizationId: ORG_ID,
        email: EMAIL,
        donationReceipts: true,
        campaignUpdates: true,
        eventInvites: true,
        newsletters: true,
        frequency: 'immediate',
        updatedAt: '2026-03-01',
      });

      const result = await getPreferences(ORG_ID, EMAIL);
      expect(mockRepo.upsertPreferences).toHaveBeenCalledWith(ORG_ID, EMAIL, {});
      expect(result.donationReceipts).toBe(true);
    });
  });

  describe('updatePreferences', () => {
    it('upserts and returns mapped preferences', async () => {
      mockRepo.upsertPreferences.mockResolvedValue({
        id: 'p-3',
        organization_id: ORG_ID,
        email: EMAIL,
        donation_receipts: true,
        campaign_updates: false,
        event_invites: true,
        newsletters: true,
        frequency: 'weekly',
        updated_at: '2026-03-10',
      });

      const result = await updatePreferences(ORG_ID, EMAIL, {
        campaignUpdates: false,
        frequency: 'weekly',
      });

      expect(mockRepo.upsertPreferences).toHaveBeenCalledWith(ORG_ID, EMAIL, {
        campaignUpdates: false,
        frequency: 'weekly',
      });
      expect(result.campaignUpdates).toBe(false);
      expect(result.frequency).toBe('weekly');
    });
  });

  describe('generatePreferenceToken / verifyPreferenceToken', () => {
    it('generates a valid token that can be verified', () => {
      const token = generatePreferenceToken(ORG_ID, EMAIL);
      expect(token.split('.')).toHaveLength(3);

      const payload = verifyPreferenceToken(token);
      expect(payload).not.toBeNull();
      expect(payload!.orgId).toBe(ORG_ID);
      expect(payload!.email).toBe(EMAIL.toLowerCase());
      expect(payload!.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));
    });

    it('lowercases email in token', () => {
      const token = generatePreferenceToken(ORG_ID, 'John@Example.COM');
      const payload = verifyPreferenceToken(token);
      expect(payload!.email).toBe('john@example.com');
    });

    it('returns null for tampered token', () => {
      const token = generatePreferenceToken(ORG_ID, EMAIL);
      const parts = token.split('.');
      // Tamper with payload
      parts[1] = parts[1]!.slice(0, -2) + 'xx';
      const tampered = parts.join('.');
      expect(verifyPreferenceToken(tampered)).toBeNull();
    });

    it('returns null for invalid format', () => {
      expect(verifyPreferenceToken('not-a-token')).toBeNull();
      expect(verifyPreferenceToken('')).toBeNull();
      expect(verifyPreferenceToken('a.b')).toBeNull();
    });

    it('returns null for expired token', () => {
      vi.useFakeTimers();
      const now = new Date('2026-01-01T00:00:00Z');
      vi.setSystemTime(now);
      const token = generatePreferenceToken(ORG_ID, EMAIL);

      // Advance 31 days past the 30-day expiry
      vi.setSystemTime(new Date('2026-02-01T00:00:01Z'));
      const payload = verifyPreferenceToken(token);
      expect(payload).toBeNull();

      vi.useRealTimers();
    });

    it('verifies token within expiry window', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
      const token = generatePreferenceToken(ORG_ID, EMAIL);

      // Advance 29 days — still valid
      vi.setSystemTime(new Date('2026-01-30T00:00:00Z'));
      const payload = verifyPreferenceToken(token);
      expect(payload).not.toBeNull();
      expect(payload!.orgId).toBe(ORG_ID);

      vi.useRealTimers();
    });
  });
});
