import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../repository.js', () => ({
  complianceRepository: {
    createDataRequest: vi.fn(),
    updateDataRequestStatus: vi.fn(),
    getContactData: vi.fn(),
    eraseContactData: vi.fn(),
    listDataRequests: vi.fn(),
    getDataRequest: vi.fn(),
    upsertConsent: vi.fn(),
    getConsentsForContact: vi.fn(),
    upsertRetentionPolicy: vi.fn(),
    getRetentionPolicies: vi.fn(),
  },
}));

vi.mock('../../../infrastructure/observability/index.js', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { complianceService } from '../service.js';
import { complianceRepository } from '../repository.js';

const mockRepo = complianceRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'org-1';
const CONTACT_ID = 'contact-1';
const EMAIL = 'john@example.com';
const USER_ID = 'user-1';

describe('complianceService', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('requestDataExport', () => {
    it('creates request, processes, and returns data', async () => {
      const request = { id: 'req-1', type: 'export', status: 'pending' };
      const contactData = { name: 'John', donations: [] };
      mockRepo.createDataRequest.mockResolvedValue(request);
      mockRepo.updateDataRequestStatus.mockResolvedValue(undefined);
      mockRepo.getContactData.mockResolvedValue(contactData);

      const result = await complianceService.requestDataExport(ORG_ID, CONTACT_ID, EMAIL, USER_ID);

      expect(mockRepo.createDataRequest).toHaveBeenCalledWith(
        ORG_ID,
        CONTACT_ID,
        EMAIL,
        'export',
        USER_ID
      );
      expect(mockRepo.updateDataRequestStatus).toHaveBeenCalledWith('req-1', 'processing');
      expect(mockRepo.getContactData).toHaveBeenCalledWith(ORG_ID, CONTACT_ID);
      expect(mockRepo.updateDataRequestStatus).toHaveBeenCalledWith('req-1', 'completed');
      expect(result).toEqual({ request, data: contactData });
    });

    it('sets status to failed on processing error', async () => {
      const request = { id: 'req-2', type: 'export', status: 'pending' };
      mockRepo.createDataRequest.mockResolvedValue(request);
      mockRepo.updateDataRequestStatus.mockResolvedValue(undefined);
      mockRepo.getContactData.mockRejectedValue(new Error('DB error'));

      await expect(
        complianceService.requestDataExport(ORG_ID, CONTACT_ID, EMAIL, USER_ID)
      ).rejects.toThrow('DB error');

      expect(mockRepo.updateDataRequestStatus).toHaveBeenCalledWith('req-2', 'failed');
    });
  });

  describe('requestDataErasure', () => {
    it('creates request, erases data, and completes', async () => {
      const request = { id: 'req-3', type: 'erasure', status: 'pending' };
      mockRepo.createDataRequest.mockResolvedValue(request);
      mockRepo.updateDataRequestStatus.mockResolvedValue(undefined);
      mockRepo.eraseContactData.mockResolvedValue(undefined);

      const result = await complianceService.requestDataErasure(ORG_ID, CONTACT_ID, EMAIL, USER_ID);

      expect(mockRepo.createDataRequest).toHaveBeenCalledWith(
        ORG_ID,
        CONTACT_ID,
        EMAIL,
        'erasure',
        USER_ID
      );
      expect(mockRepo.eraseContactData).toHaveBeenCalledWith(ORG_ID, CONTACT_ID);
      expect(mockRepo.updateDataRequestStatus).toHaveBeenCalledWith('req-3', 'completed');
      expect(result).toEqual(request);
    });

    it('sets status to failed on erasure error', async () => {
      const request = { id: 'req-4', type: 'erasure', status: 'pending' };
      mockRepo.createDataRequest.mockResolvedValue(request);
      mockRepo.updateDataRequestStatus.mockResolvedValue(undefined);
      mockRepo.eraseContactData.mockRejectedValue(new Error('Erase failed'));

      await expect(
        complianceService.requestDataErasure(ORG_ID, CONTACT_ID, EMAIL, USER_ID)
      ).rejects.toThrow('Erase failed');

      expect(mockRepo.updateDataRequestStatus).toHaveBeenCalledWith('req-4', 'failed');
    });
  });

  describe('listDataRequests', () => {
    it('delegates to repository with defaults', async () => {
      mockRepo.listDataRequests.mockResolvedValue([]);
      await complianceService.listDataRequests(ORG_ID);
      expect(mockRepo.listDataRequests).toHaveBeenCalledWith(ORG_ID, undefined, undefined);
    });

    it('passes limit and offset', async () => {
      mockRepo.listDataRequests.mockResolvedValue([]);
      await complianceService.listDataRequests(ORG_ID, 10, 20);
      expect(mockRepo.listDataRequests).toHaveBeenCalledWith(ORG_ID, 10, 20);
    });
  });

  describe('getDataRequest', () => {
    it('delegates to repository', async () => {
      const request = { id: 'req-5' };
      mockRepo.getDataRequest.mockResolvedValue(request);
      const result = await complianceService.getDataRequest(ORG_ID, 'req-5');
      expect(result).toEqual(request);
      expect(mockRepo.getDataRequest).toHaveBeenCalledWith(ORG_ID, 'req-5');
    });
  });

  describe('updateConsent', () => {
    it('delegates to repository', async () => {
      const consent = { id: 'c-1', granted: true };
      mockRepo.upsertConsent.mockResolvedValue(consent);

      const result = await complianceService.updateConsent(
        ORG_ID,
        CONTACT_ID,
        'marketing',
        true,
        '127.0.0.1',
        'form'
      );

      expect(mockRepo.upsertConsent).toHaveBeenCalledWith(
        ORG_ID,
        CONTACT_ID,
        'marketing',
        true,
        '127.0.0.1',
        'form'
      );
      expect(result).toEqual(consent);
    });

    it('handles null IP address', async () => {
      mockRepo.upsertConsent.mockResolvedValue({ id: 'c-2' });
      await complianceService.updateConsent(ORG_ID, CONTACT_ID, 'analytics', false, null, 'api');
      expect(mockRepo.upsertConsent).toHaveBeenCalledWith(
        ORG_ID,
        CONTACT_ID,
        'analytics',
        false,
        null,
        'api'
      );
    });
  });

  describe('getConsentsForContact', () => {
    it('delegates to repository', async () => {
      const consents = [{ type: 'marketing', granted: true }];
      mockRepo.getConsentsForContact.mockResolvedValue(consents);
      const result = await complianceService.getConsentsForContact(ORG_ID, CONTACT_ID);
      expect(result).toEqual(consents);
    });
  });

  describe('upsertRetentionPolicy', () => {
    it('delegates to repository', async () => {
      const policy = { entityType: 'donation', retentionDays: 365 };
      mockRepo.upsertRetentionPolicy.mockResolvedValue(policy);

      const result = await complianceService.upsertRetentionPolicy(
        ORG_ID,
        'donation',
        365,
        'anonymize',
        true
      );

      expect(mockRepo.upsertRetentionPolicy).toHaveBeenCalledWith(
        ORG_ID,
        'donation',
        365,
        'anonymize',
        true
      );
      expect(result).toEqual(policy);
    });
  });

  describe('getRetentionPolicies', () => {
    it('delegates to repository', async () => {
      const policies = [{ entityType: 'contact', retentionDays: 730 }];
      mockRepo.getRetentionPolicies.mockResolvedValue(policies);
      const result = await complianceService.getRetentionPolicies(ORG_ID);
      expect(result).toEqual(policies);
    });
  });
});
