/**
 * Offline Payment Service Unit Tests
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../../infrastructure/database/kysely.js', () => ({
  db: {},
  withTransaction: vi.fn(),
}));

vi.mock('../repository.js', () => ({
  offlinePaymentRepository: {
    getPaymentMethods: vi.fn(),
    upsertPaymentMethod: vi.fn(),
    getEnabledPublicMethods: vi.fn(),
    createReport: vi.fn(),
    listReports: vi.fn(),
    getReportById: vi.fn(),
    updateReportReview: vi.fn(),
    getPendingCount: vi.fn(),
  },
}));

vi.mock('../../campaigns/repositories/campaign.repository.js', () => ({
  campaignRepository: {
    findBySlugForPayment: vi.fn(),
  },
}));

vi.mock('../../../infrastructure/events/bus.js', () => ({
  eventBus: { publish: vi.fn() },
}));

vi.mock('../../../infrastructure/events/domain-events.js', () => ({
  DomainEvents: {
    DONATION_CREATED: 'DONATION_CREATED',
    OFFLINE_PAYMENT_REPORTED: 'OFFLINE_PAYMENT_REPORTED',
    OFFLINE_PAYMENT_CONFIRMED: 'OFFLINE_PAYMENT_CONFIRMED',
    OFFLINE_PAYMENT_REJECTED: 'OFFLINE_PAYMENT_REJECTED',
  },
}));

vi.mock('../../../infrastructure/cache/redis.js', () => ({
  cache: { deletePattern: vi.fn() },
}));

import { offlinePaymentService } from '../service.js';
import { offlinePaymentRepository } from '../repository.js';
import { campaignRepository } from '../../campaigns/repositories/campaign.repository.js';

const repo = offlinePaymentRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const campaignRepo = campaignRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;

beforeEach(() => {
  vi.clearAllMocks();
});

describe('getPublicPaymentMethods', () => {
  it('throws notFound for missing campaign', async () => {
    campaignRepo.findBySlugForPayment.mockResolvedValueOnce(null);
    await expect(
      offlinePaymentService.getPublicPaymentMethods('test-org', 'no-such-slug')
    ).rejects.toThrow('Campaign not found');
  });

  it('returns mapped public methods', async () => {
    campaignRepo.findBySlugForPayment.mockResolvedValueOnce({
      id: 'c-1',
      organizationId: 'org-1',
    });
    repo.getEnabledPublicMethods.mockResolvedValueOnce([
      {
        method: 'check',
        displayName: 'Check',
        instructions: 'Mail to PO Box 123',
        checkPayableTo: 'Org Inc',
        checkMailAddress: '123 Main St',
        accountIdentifier: null,
      },
    ]);

    const result = await offlinePaymentService.getPublicPaymentMethods('test-org', 'my-campaign');
    expect(result).toEqual([
      {
        method: 'check',
        displayName: 'Check',
        instructions: 'Mail to PO Box 123',
        checkPayableTo: 'Org Inc',
        checkMailAddress: '123 Main St',
      },
    ]);
  });
});

describe('getReport', () => {
  it('throws notFound for missing report', async () => {
    repo.getReportById.mockResolvedValueOnce(null);
    await expect(offlinePaymentService.getReport('org-1', 'bad-id')).rejects.toThrow(
      'Report not found'
    );
  });

  it('returns report when found', async () => {
    const report = { id: 'r-1', donorName: 'Jane', reviewStatus: 'pending' };
    repo.getReportById.mockResolvedValueOnce(report);
    const result = await offlinePaymentService.getReport('org-1', 'r-1');
    expect(result).toEqual(report);
  });
});

describe('reviewReport', () => {
  it('throws notFound for missing report', async () => {
    repo.getReportById.mockResolvedValueOnce(null);
    await expect(
      offlinePaymentService.reviewReport('org-1', 'bad-id', { action: 'confirm' }, 'user-1')
    ).rejects.toThrow('Report not found');
  });

  it('throws badRequest for already-reviewed report', async () => {
    repo.getReportById.mockResolvedValueOnce({
      id: 'r-1',
      reviewStatus: 'confirmed',
    });
    await expect(
      offlinePaymentService.reviewReport('org-1', 'r-1', { action: 'confirm' }, 'user-1')
    ).rejects.toThrow('already been reviewed');
  });
});

describe('createPublicOfflineReport', () => {
  it('throws notFound for missing campaign', async () => {
    campaignRepo.findBySlugForPayment.mockResolvedValueOnce(null);
    await expect(
      offlinePaymentService.createPublicOfflineReport('test-org', 'no-slug', {
        donorName: 'Test',
        paymentMethod: 'zelle',
        amountCents: 1000,
      })
    ).rejects.toThrow('Campaign not found');
  });

  it('creates report with resolved campaign', async () => {
    campaignRepo.findBySlugForPayment.mockResolvedValueOnce({
      id: 'c-1',
      organizationId: 'org-1',
    });
    const mockReport = {
      id: 'rpt-1',
      organizationId: 'org-1',
      campaignId: 'c-1',
      donorName: 'Donor',
      amountCents: 2500,
      reviewStatus: 'pending',
    };
    repo.createReport.mockResolvedValueOnce(mockReport);

    const result = await offlinePaymentService.createPublicOfflineReport(
      'test-org',
      'my-campaign',
      {
        donorName: 'Donor',
        paymentMethod: 'cash',
        amountCents: 2500,
      }
    );

    expect(result.id).toBe('rpt-1');
    expect(repo.createReport).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: 'org-1',
        campaignId: 'c-1',
        donorName: 'Donor',
        amountCents: 2500,
      })
    );
  });
});
