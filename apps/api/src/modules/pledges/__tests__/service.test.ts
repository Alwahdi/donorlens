import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../repository.js', () => ({
  pledgeRepository: {
    findPaginated: vi.fn(),
    findWithInstallments: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    softDelete: vi.fn(),
    createInstallments: vi.fn(),
    updatePendingInstallments: vi.fn(),
    getInstallment: vi.fn(),
    updateInstallment: vi.fn(),
    recalcPaidAmount: vi.fn(),
    getStats: vi.fn(),
    getReportByCampaign: vi.fn(),
  },
  PledgeRepository: class {},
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

vi.mock('../../../infrastructure/database/kysely.js', () => ({
  withTransaction: vi.fn((fn: any) => fn()),
}));

import { PledgeService } from '../service.js';
import { pledgeRepository } from '../repository.js';
import { cache } from '../../../infrastructure/cache/redis.js';

const mockRepo = pledgeRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockCache = cache as unknown as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'org-1';
const USER_ID = 'user-1';
const PLEDGE_ID = 'pledge-1';

const mockPledge = {
  id: PLEDGE_ID,
  organizationId: ORG_ID,
  totalAmount: 1200,
  schedule: 'monthly',
  status: 'active',
  installments: [],
};

describe('PledgeService', () => {
  let service: PledgeService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new PledgeService(pledgeRepository as any);
  });

  describe('listPledges', () => {
    it('delegates to repository', async () => {
      mockRepo.findPaginated.mockResolvedValue({ data: [], pagination: {} });
      await service.listPledges(ORG_ID, { page: 1, limit: 20 } as any);
      expect(mockRepo.findPaginated).toHaveBeenCalledWith(ORG_ID, { page: 1, limit: 20 });
    });
  });

  describe('getPledge', () => {
    it('returns pledge with installments', async () => {
      mockRepo.findWithInstallments.mockResolvedValue(mockPledge);
      const result = await service.getPledge(ORG_ID, PLEDGE_ID);
      expect(result).toEqual(mockPledge);
    });

    it('throws NotFoundError when not found', async () => {
      mockRepo.findWithInstallments.mockResolvedValue(null);
      await expect(service.getPledge(ORG_ID, PLEDGE_ID)).rejects.toThrow('Pledge not found');
    });
  });

  describe('createPledge', () => {
    it('creates pledge with monthly installments', async () => {
      mockRepo.create.mockResolvedValue({ id: PLEDGE_ID });
      mockRepo.createInstallments.mockResolvedValue(undefined);
      mockRepo.findWithInstallments.mockResolvedValue(mockPledge);
      mockCache.delete.mockReturnValue(undefined);

      await service.createPledge(
        ORG_ID,
        {
          contactId: 'c1',
          totalAmount: 1200,
          schedule: 'monthly',
          startDate: '2026-01-01',
          endDate: '2026-12-31',
        } as any,
        USER_ID
      );

      expect(mockRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ organization_id: ORG_ID, total_amount: 1200 })
      );
      expect(mockRepo.createInstallments).toHaveBeenCalled();
    });

    it('creates one_time pledge with single installment', async () => {
      mockRepo.create.mockResolvedValue({ id: PLEDGE_ID });
      mockRepo.createInstallments.mockResolvedValue(undefined);
      mockRepo.findWithInstallments.mockResolvedValue(mockPledge);
      mockCache.delete.mockReturnValue(undefined);

      await service.createPledge(
        ORG_ID,
        {
          contactId: 'c1',
          totalAmount: 500,
          schedule: 'one_time',
          startDate: '2026-06-01',
        } as any,
        USER_ID
      );

      expect(mockRepo.createInstallments).toHaveBeenCalledWith([
        expect.objectContaining({ amount: 500 }),
      ]);
    });
  });

  describe('updatePledge', () => {
    it('updates pledge fields', async () => {
      mockRepo.findWithInstallments
        .mockResolvedValueOnce(mockPledge)
        .mockResolvedValueOnce({ ...mockPledge, notes: 'updated' });
      mockRepo.update.mockResolvedValue(undefined);
      mockCache.delete.mockReturnValue(undefined);
      const result = await service.updatePledge(
        ORG_ID,
        PLEDGE_ID,
        { notes: 'updated' } as any,
        USER_ID
      );
      expect(mockRepo.update).toHaveBeenCalledWith(
        PLEDGE_ID,
        ORG_ID,
        expect.objectContaining({ notes: 'updated' })
      );
    });

    it('cancels pending installments when status is cancelled', async () => {
      mockRepo.findWithInstallments
        .mockResolvedValueOnce(mockPledge)
        .mockResolvedValueOnce(mockPledge);
      mockRepo.update.mockResolvedValue(undefined);
      mockRepo.updatePendingInstallments.mockResolvedValue(undefined);
      mockCache.delete.mockReturnValue(undefined);
      await service.updatePledge(ORG_ID, PLEDGE_ID, { status: 'cancelled' } as any, USER_ID);
      expect(mockRepo.updatePendingInstallments).toHaveBeenCalledWith(PLEDGE_ID, 'cancelled');
    });

    it('throws when not found', async () => {
      mockRepo.findWithInstallments.mockResolvedValue(null);
      await expect(service.updatePledge(ORG_ID, PLEDGE_ID, {} as any, USER_ID)).rejects.toThrow(
        'Pledge not found'
      );
    });
  });

  describe('deletePledge', () => {
    it('soft deletes and invalidates cache', async () => {
      mockRepo.softDelete.mockResolvedValue(undefined);
      mockCache.delete.mockReturnValue(undefined);
      await service.deletePledge(ORG_ID, PLEDGE_ID, USER_ID);
      expect(mockRepo.softDelete).toHaveBeenCalledWith(PLEDGE_ID, ORG_ID, USER_ID);
      expect(mockCache.delete).toHaveBeenCalledWith(`pledges:stats:${ORG_ID}`);
    });
  });

  describe('recordPayment', () => {
    it('records payment and recalculates', async () => {
      mockRepo.findWithInstallments.mockResolvedValueOnce({
        ...mockPledge,
        totalAmount: 1000,
        total_amount: 1000,
      });
      mockRepo.getInstallment.mockResolvedValue({
        id: 'inst-1',
        pledgeId: PLEDGE_ID,
        amount: 100,
        paidAmount: 0,
        status: 'pending',
      });
      mockRepo.updateInstallment.mockResolvedValue(undefined);
      mockRepo.recalcPaidAmount.mockResolvedValue(100);
      mockRepo.findWithInstallments.mockResolvedValueOnce(mockPledge);
      mockRepo.update.mockResolvedValue(undefined);
      mockCache.delete.mockReturnValue(undefined);

      await service.recordPayment(
        ORG_ID,
        PLEDGE_ID,
        { installmentId: 'inst-1', amount: 100 } as any,
        USER_ID
      );

      expect(mockRepo.updateInstallment).toHaveBeenCalledWith(
        'inst-1',
        expect.objectContaining({ paid_amount: 100, status: 'paid' })
      );
    });

    it('marks pledge fulfilled when fully paid', async () => {
      mockRepo.findWithInstallments.mockResolvedValueOnce({
        ...mockPledge,
        totalAmount: 100,
        total_amount: 100,
      });
      mockRepo.getInstallment.mockResolvedValue({
        id: 'inst-1',
        pledgeId: PLEDGE_ID,
        amount: 100,
        paidAmount: 0,
        status: 'pending',
      });
      mockRepo.updateInstallment.mockResolvedValue(undefined);
      mockRepo.recalcPaidAmount.mockResolvedValue(100);
      mockRepo.update.mockResolvedValue(undefined);
      mockRepo.findWithInstallments.mockResolvedValueOnce(mockPledge);
      mockCache.delete.mockReturnValue(undefined);

      await service.recordPayment(
        ORG_ID,
        PLEDGE_ID,
        { installmentId: 'inst-1', amount: 100 } as any,
        USER_ID
      );

      expect(mockRepo.update).toHaveBeenCalledWith(
        PLEDGE_ID,
        ORG_ID,
        expect.objectContaining({ status: 'fulfilled' })
      );
    });

    it('throws when pledge not found', async () => {
      mockRepo.findWithInstallments.mockResolvedValue(null);
      await expect(
        service.recordPayment(
          ORG_ID,
          PLEDGE_ID,
          { installmentId: 'inst-1', amount: 50 } as any,
          USER_ID
        )
      ).rejects.toThrow('Pledge not found');
    });

    it('throws when installment not found', async () => {
      mockRepo.findWithInstallments.mockResolvedValue(mockPledge);
      mockRepo.getInstallment.mockResolvedValue(null);
      await expect(
        service.recordPayment(
          ORG_ID,
          PLEDGE_ID,
          { installmentId: 'inst-x', amount: 50 } as any,
          USER_ID
        )
      ).rejects.toThrow('Installment not found');
    });

    it('throws when installment belongs to wrong pledge', async () => {
      mockRepo.findWithInstallments.mockResolvedValue(mockPledge);
      mockRepo.getInstallment.mockResolvedValue({
        id: 'inst-1',
        pledgeId: 'other-pledge',
        amount: 100,
        paidAmount: 0,
      });
      await expect(
        service.recordPayment(
          ORG_ID,
          PLEDGE_ID,
          { installmentId: 'inst-1', amount: 50 } as any,
          USER_ID
        )
      ).rejects.toThrow('does not belong');
    });
  });

  describe('getStats', () => {
    it('computes stats from raw data', async () => {
      mockCache.getOrSet.mockImplementation(async (_k: string, fn: () => Promise<any>) => fn());
      mockRepo.getStats.mockResolvedValue({
        total_pledged_active: 10000,
        total_received: 5000,
        overdue_count: 2,
        overdue_amount: 500,
        active_count: 5,
        fulfilled_count: 3,
        cancelled_count: 1,
        written_off_count: 0,
      });
      const result = await service.getStats(ORG_ID);
      expect(result.totalPledgedActive).toBe(10000);
      expect(result.fulfillmentRate).toBe(50);
      expect(result.overdueCount).toBe(2);
    });

    it('returns zeros when raw is null', async () => {
      mockCache.getOrSet.mockImplementation(async (_k: string, fn: () => Promise<any>) => fn());
      mockRepo.getStats.mockResolvedValue(null);
      const result = await service.getStats(ORG_ID);
      expect(result.totalPledgedActive).toBe(0);
      expect(result.fulfillmentRate).toBe(0);
    });

    it('handles zero totalActive without division error', async () => {
      mockCache.getOrSet.mockImplementation(async (_k: string, fn: () => Promise<any>) => fn());
      mockRepo.getStats.mockResolvedValue({ total_pledged_active: 0, total_received: 0 });
      const result = await service.getStats(ORG_ID);
      expect(result.fulfillmentRate).toBe(0);
    });
  });

  describe('getReports', () => {
    it('delegates to repository', async () => {
      mockRepo.getReportByCampaign.mockResolvedValue([]);
      await service.getReports(ORG_ID);
      expect(mockRepo.getReportByCampaign).toHaveBeenCalledWith(ORG_ID);
    });
  });
});
