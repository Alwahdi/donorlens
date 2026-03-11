import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../repository.js', () => ({
  recurringDonationRepository: {
    findPaginated: vi.fn(),
    findById: vi.fn(),
    getDunningEvents: vi.fn(),
    getMetrics: vi.fn(),
    createDunningEvent: vi.fn(),
    update: vi.fn(),
    findByPortalTokenHash: vi.fn(),
  },
  RecurringDonationRepository: class {},
}));

vi.mock('../../../infrastructure/cache/redis.js', () => ({
  cache: { getOrSet: vi.fn(), delete: vi.fn() },
}));

vi.mock('../../../infrastructure/errors/index.js', () => ({
  NotFoundError: class extends Error {
    constructor(m: string) {
      super(m);
      this.name = 'NotFoundError';
    }
  },
  badRequest: (m: string) => {
    const e = new Error(m);
    (e as any).statusCode = 400;
    return e;
  },
}));

import { RecurringDonationService } from '../service.js';
import { recurringDonationRepository } from '../repository.js';
import { cache } from '../../../infrastructure/cache/redis.js';

const mockRepo = recurringDonationRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockCache = cache as unknown as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'org-1';
const SUB_ID = 'sub-1';
const mockSub = { id: SUB_ID, organizationId: ORG_ID, status: 'active', amountCents: 5000 };

describe('RecurringDonationService', () => {
  let service: RecurringDonationService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new RecurringDonationService(recurringDonationRepository as any);
  });

  describe('listSubscriptions', () => {
    it('delegates to repository', async () => {
      mockRepo.findPaginated.mockResolvedValue({ data: [], pagination: {} });
      await service.listSubscriptions(ORG_ID, { page: 1 } as any);
      expect(mockRepo.findPaginated).toHaveBeenCalledWith(ORG_ID, { page: 1 });
    });
  });

  describe('getSubscription', () => {
    it('returns subscription with dunning events', async () => {
      mockRepo.findById.mockResolvedValue(mockSub);
      mockRepo.getDunningEvents.mockResolvedValue([{ id: 'de1' }]);
      const result = await service.getSubscription(ORG_ID, SUB_ID);
      expect(result.dunningEvents).toHaveLength(1);
    });

    it('throws when not found', async () => {
      mockRepo.findById.mockResolvedValue(null);
      await expect(service.getSubscription(ORG_ID, SUB_ID)).rejects.toThrow('not found');
    });
  });

  describe('getMetrics', () => {
    it('computes metrics from raw data', async () => {
      mockCache.getOrSet.mockImplementation(async (_k: string, fn: () => Promise<any>) => fn());
      mockRepo.getMetrics.mockResolvedValue({
        activeCount: 10,
        activeMrr: 5000,
        pastDueCount: 2,
        pastDueAmount: 500,
        pausedCount: 1,
        canceledLast30: 3,
        active30Ago: 15,
      });
      const result = await service.getMetrics(ORG_ID);
      expect(result.activeCount).toBe(10);
      expect(result.monthlyChurnRate).toBe(20);
    });

    it('returns zeros when raw is null', async () => {
      mockCache.getOrSet.mockImplementation(async (_k: string, fn: () => Promise<any>) => fn());
      mockRepo.getMetrics.mockResolvedValue(null);
      const result = await service.getMetrics(ORG_ID);
      expect(result.activeCount).toBe(0);
      expect(result.monthlyChurnRate).toBe(0);
    });

    it('handles zero active30Ago', async () => {
      mockCache.getOrSet.mockImplementation(async (_k: string, fn: () => Promise<any>) => fn());
      mockRepo.getMetrics.mockResolvedValue({
        activeCount: 0,
        activeMrr: 0,
        pastDueCount: 0,
        pastDueAmount: 0,
        pausedCount: 0,
        canceledLast30: 0,
        active30Ago: 0,
      });
      const result = await service.getMetrics(ORG_ID);
      expect(result.monthlyChurnRate).toBe(0);
    });
  });

  describe('retryPayment', () => {
    it('retries past_due subscription', async () => {
      mockRepo.findById.mockResolvedValue({ ...mockSub, status: 'past_due' });
      mockRepo.createDunningEvent.mockResolvedValue(undefined);
      const result = await service.retryPayment(ORG_ID, SUB_ID);
      expect(result.success).toBe(true);
      expect(mockRepo.createDunningEvent).toHaveBeenCalledWith(
        expect.objectContaining({ event_type: 'manual_retry' })
      );
    });

    it('retries unpaid subscription', async () => {
      mockRepo.findById.mockResolvedValue({ ...mockSub, status: 'unpaid' });
      mockRepo.createDunningEvent.mockResolvedValue(undefined);
      const result = await service.retryPayment(ORG_ID, SUB_ID);
      expect(result.success).toBe(true);
    });

    it('throws for active subscription', async () => {
      mockRepo.findById.mockResolvedValue(mockSub);
      await expect(service.retryPayment(ORG_ID, SUB_ID)).rejects.toThrow('only retry failed');
    });

    it('throws when not found', async () => {
      mockRepo.findById.mockResolvedValue(null);
      await expect(service.retryPayment(ORG_ID, SUB_ID)).rejects.toThrow('not found');
    });
  });

  describe('pauseSubscription', () => {
    it('pauses active subscription', async () => {
      mockRepo.findById.mockResolvedValue(mockSub);
      mockRepo.update.mockResolvedValue(undefined);
      mockCache.delete.mockReturnValue(undefined);
      const result = await service.pauseSubscription(ORG_ID, SUB_ID);
      expect(result.success).toBe(true);
      expect(mockRepo.update).toHaveBeenCalledWith(
        SUB_ID,
        expect.objectContaining({ status: 'paused' })
      );
    });

    it('accepts optional resumeAt', async () => {
      mockRepo.findById.mockResolvedValue(mockSub);
      mockRepo.update.mockResolvedValue(undefined);
      mockCache.delete.mockReturnValue(undefined);
      await service.pauseSubscription(ORG_ID, SUB_ID, '2026-06-01');
      expect(mockRepo.update).toHaveBeenCalledWith(
        SUB_ID,
        expect.objectContaining({ resume_at: expect.any(Date) })
      );
    });

    it('throws for non-active subscription', async () => {
      mockRepo.findById.mockResolvedValue({ ...mockSub, status: 'paused' });
      await expect(service.pauseSubscription(ORG_ID, SUB_ID)).rejects.toThrow('only pause active');
    });
  });

  describe('resumeSubscription', () => {
    it('resumes paused subscription', async () => {
      mockRepo.findById.mockResolvedValue({ ...mockSub, status: 'paused' });
      mockRepo.update.mockResolvedValue(undefined);
      mockCache.delete.mockReturnValue(undefined);
      const result = await service.resumeSubscription(ORG_ID, SUB_ID);
      expect(result.success).toBe(true);
    });

    it('throws for non-paused subscription', async () => {
      mockRepo.findById.mockResolvedValue(mockSub);
      await expect(service.resumeSubscription(ORG_ID, SUB_ID)).rejects.toThrow(
        'only resume paused'
      );
    });
  });

  describe('cancelSubscription', () => {
    it('cancels immediately', async () => {
      mockRepo.findById.mockResolvedValue(mockSub);
      mockRepo.update.mockResolvedValue(undefined);
      mockCache.delete.mockReturnValue(undefined);
      await service.cancelSubscription(ORG_ID, SUB_ID, 'no longer needed', true);
      expect(mockRepo.update).toHaveBeenCalledWith(
        SUB_ID,
        expect.objectContaining({ status: 'canceled', cancellation_reason: 'no longer needed' })
      );
    });

    it('cancels at period end', async () => {
      mockRepo.findById.mockResolvedValue(mockSub);
      mockRepo.update.mockResolvedValue(undefined);
      mockCache.delete.mockReturnValue(undefined);
      await service.cancelSubscription(ORG_ID, SUB_ID);
      expect(mockRepo.update).toHaveBeenCalledWith(
        SUB_ID,
        expect.objectContaining({ cancel_at_period_end: true })
      );
    });

    it('throws for already canceled', async () => {
      mockRepo.findById.mockResolvedValue({ ...mockSub, status: 'canceled' });
      await expect(service.cancelSubscription(ORG_ID, SUB_ID)).rejects.toThrow('Already canceled');
    });
  });

  describe('generatePortalLink', () => {
    it('generates token and returns it with expiry', async () => {
      mockRepo.findById.mockResolvedValue(mockSub);
      mockRepo.update.mockResolvedValue(undefined);
      const result = await service.generatePortalLink(ORG_ID, SUB_ID);
      expect(result.token).toBeDefined();
      expect(result.token.length).toBe(64);
      expect(result.expiresAt).toBeInstanceOf(Date);
    });

    it('throws when not found', async () => {
      mockRepo.findById.mockResolvedValue(null);
      await expect(service.generatePortalLink(ORG_ID, SUB_ID)).rejects.toThrow('not found');
    });
  });

  describe('portal methods', () => {
    it('getByPortalToken returns subscription for valid token', async () => {
      mockRepo.findByPortalTokenHash.mockResolvedValue(mockSub);
      const result = await service.getByPortalToken('abc123');
      expect(result).toEqual(mockSub);
    });

    it('getByPortalToken throws for invalid token', async () => {
      mockRepo.findByPortalTokenHash.mockResolvedValue(null);
      await expect(service.getByPortalToken('bad')).rejects.toThrow('Invalid or expired');
    });

    it('updateAmountFromPortal updates active subscription', async () => {
      mockRepo.findByPortalTokenHash.mockResolvedValue(mockSub);
      mockRepo.update.mockResolvedValue(undefined);
      const result = await service.updateAmountFromPortal('token', 10000);
      expect(result.newAmountCents).toBe(10000);
    });

    it('updateAmountFromPortal rejects non-active', async () => {
      mockRepo.findByPortalTokenHash.mockResolvedValue({ ...mockSub, status: 'paused' });
      await expect(service.updateAmountFromPortal('token', 10000)).rejects.toThrow('non-active');
    });

    it('pauseFromPortal pauses active', async () => {
      mockRepo.findByPortalTokenHash.mockResolvedValue(mockSub);
      mockRepo.update.mockResolvedValue(undefined);
      const result = await service.pauseFromPortal('token');
      expect(result.success).toBe(true);
    });

    it('resumeFromPortal resumes paused', async () => {
      mockRepo.findByPortalTokenHash.mockResolvedValue({ ...mockSub, status: 'paused' });
      mockRepo.update.mockResolvedValue(undefined);
      const result = await service.resumeFromPortal('token');
      expect(result.success).toBe(true);
    });

    it('cancelFromPortal cancels with reason', async () => {
      mockRepo.findByPortalTokenHash.mockResolvedValue(mockSub);
      mockRepo.update.mockResolvedValue(undefined);
      const result = await service.cancelFromPortal('token', 'too expensive');
      expect(result.success).toBe(true);
      expect(mockRepo.update).toHaveBeenCalledWith(
        SUB_ID,
        expect.objectContaining({ cancellation_reason: 'too expensive' })
      );
    });

    it('cancelFromPortal uses default reason', async () => {
      mockRepo.findByPortalTokenHash.mockResolvedValue(mockSub);
      mockRepo.update.mockResolvedValue(undefined);
      await service.cancelFromPortal('token');
      expect(mockRepo.update).toHaveBeenCalledWith(
        SUB_ID,
        expect.objectContaining({ cancellation_reason: 'Donor-initiated cancellation' })
      );
    });
  });
});
