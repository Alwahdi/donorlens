import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DonationService } from '../service.js';
import { NotFoundError } from '../../../infrastructure/errors/index.js';

vi.mock('../repositories/donation.repository.js', () => ({
  donationRepository: {
    findPaginated: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    softDelete: vi.fn(),
  },
  DonationRepository: class {},
}));

vi.mock('../../../infrastructure/cache/redis.js', () => ({
  cache: {
    getOrSet: vi.fn(),
    clear: vi.fn(),
    get: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
    deletePattern: vi.fn(),
  },
}));

vi.mock('../../../infrastructure/events/bus.js', () => ({
  eventBus: { publish: vi.fn() },
}));

const mockExecuteTakeFirst = vi.fn().mockResolvedValue(null);
const mockExecute = vi.fn().mockResolvedValue([]);
const mockExecuteTakeFirstOrThrow = vi.fn().mockResolvedValue({ id: 'contact-new-123' });

vi.mock('../../../infrastructure/database/kysely.js', () => {
  const createChainProxy = (): any =>
    new Proxy(
      {},
      {
        get(_target, prop) {
          if (prop === 'executeTakeFirst') return mockExecuteTakeFirst;
          if (prop === 'execute') return mockExecute;
          if (prop === 'executeTakeFirstOrThrow') return mockExecuteTakeFirstOrThrow;
          return vi.fn().mockReturnValue(createChainProxy());
        },
      }
    );
  return {
    db: createChainProxy(),
    withTransaction: vi.fn().mockImplementation(async (fn: any) => fn(createChainProxy())),
  };
});

vi.mock('../../../infrastructure/pdf/receipt.js', () => ({
  generateReceiptPdf: vi.fn().mockResolvedValue(Buffer.from('mock-pdf')),
}));

import { donationRepository } from '../repositories/donation.repository.js';
import { cache } from '../../../infrastructure/cache/redis.js';
import { eventBus } from '../../../infrastructure/events/bus.js';

const mockRepo = donationRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockCache = cache as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockBus = eventBus as unknown as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'org-test-123';
const USER_ID = 'user-test-456';
const DONATION_ID = 'donation-test-789';

const mockDonation = {
  id: DONATION_ID,
  organization_id: ORG_ID,
  amount: 10000,
  currency: 'usd',
  status: 'succeeded',
  donorName: 'John Donor',
};

describe('DonationService', () => {
  let service: DonationService;

  beforeEach(() => {
    vi.clearAllMocks();
    mockExecuteTakeFirst.mockResolvedValue(null);
    mockExecute.mockResolvedValue([]);
    service = new DonationService(donationRepository as any);
  });

  describe('listDonations', () => {
    it('uses cache with correct key and TTL', async () => {
      const page = { data: [mockDonation], pagination: { total: 1, page: 1, limit: 20 } };
      mockCache.getOrSet.mockResolvedValueOnce(page);

      await service.listDonations(ORG_ID, { page: 1, limit: 20 } as any);

      expect(mockCache.getOrSet).toHaveBeenCalledWith(
        expect.stringContaining(`donations:list:${ORG_ID}`),
        expect.any(Function),
        300
      );
    });

    it('delegates to repository on cache miss', async () => {
      const page = { data: [mockDonation], pagination: { total: 1, page: 1, limit: 20 } };
      mockCache.getOrSet.mockImplementationOnce(async (_k: string, f: () => Promise<any>) => f());
      mockRepo.findPaginated.mockResolvedValueOnce(page);

      const result = await service.listDonations(ORG_ID, { page: 1, limit: 20 } as any);

      expect(mockRepo.findPaginated).toHaveBeenCalledWith(ORG_ID, { page: 1, limit: 20 });
      expect(result).toEqual(page);
    });
  });

  describe('getDonation', () => {
    it('returns donation when found', async () => {
      mockExecuteTakeFirst.mockResolvedValueOnce(mockDonation);

      const result = await service.getDonation(ORG_ID, DONATION_ID);

      expect(result).toEqual(mockDonation);
    });

    it('throws NotFoundError when not found', async () => {
      mockExecuteTakeFirst.mockResolvedValueOnce(null);

      await expect(service.getDonation(ORG_ID, DONATION_ID)).rejects.toThrow(NotFoundError);
    });

    it('throws NotFoundError with correct code', async () => {
      mockExecuteTakeFirst.mockResolvedValueOnce(null);

      await expect(service.getDonation(ORG_ID, DONATION_ID)).rejects.toMatchObject({
        code: 'DONATION_NOT_FOUND',
      });
    });
  });

  describe('createDonation', () => {
    const createDto = {
      amount: 5000,
      currency: 'usd',
      donorName: 'Alice',
      date: '2026-01-01',
      paymentMethod: 'card',
    };

    it('creates and returns donation', async () => {
      mockExecuteTakeFirstOrThrow.mockResolvedValue(mockDonation);
      mockBus.publish.mockResolvedValueOnce(undefined);

      const result = await service.createDonation(ORG_ID, createDto as any, USER_ID);

      expect(result).toEqual(mockDonation);
    });

    it('publishes donation.created event', async () => {
      mockExecuteTakeFirstOrThrow.mockResolvedValue(mockDonation);
      mockBus.publish.mockResolvedValueOnce(undefined);

      await service.createDonation(ORG_ID, createDto as any, USER_ID);

      expect(mockBus.publish).toHaveBeenCalledWith(
        'donation.created',
        expect.objectContaining({
          donationId: DONATION_ID,
          organizationId: ORG_ID,
          userId: USER_ID,
        })
      );
    });
  });

  describe('updateDonation', () => {
    it('fetches existing, updates, and publishes event', async () => {
      const updated = { ...mockDonation, amount: 20000 };
      mockExecuteTakeFirst.mockResolvedValueOnce(mockDonation); // getDonation
      mockRepo.update.mockResolvedValueOnce(updated);
      mockBus.publish.mockResolvedValueOnce(undefined);

      const result = await service.updateDonation(
        ORG_ID,
        DONATION_ID,
        { amount: 20000 } as any,
        USER_ID
      );

      expect(result).toEqual(updated);
      expect(mockBus.publish).toHaveBeenCalledWith(
        'donation.updated',
        expect.objectContaining({
          before: mockDonation,
          after: updated,
        })
      );
    });

    it('throws NotFoundError when donation not found', async () => {
      mockExecuteTakeFirst.mockResolvedValueOnce(null); // getDonation returns null

      await expect(service.updateDonation(ORG_ID, DONATION_ID, {} as any, USER_ID)).rejects.toThrow(
        NotFoundError
      );
    });

    it('throws NotFoundError when update returns null', async () => {
      mockExecuteTakeFirst.mockResolvedValueOnce(mockDonation); // getDonation succeeds
      mockRepo.update.mockResolvedValueOnce(null);

      await expect(service.updateDonation(ORG_ID, DONATION_ID, {} as any, USER_ID)).rejects.toThrow(
        NotFoundError
      );
    });
  });

  describe('deleteDonation', () => {
    it('soft-deletes and publishes event', async () => {
      mockExecuteTakeFirst.mockResolvedValueOnce(mockDonation); // getDonation
      mockRepo.softDelete.mockResolvedValueOnce(true);
      mockBus.publish.mockResolvedValueOnce(undefined);

      await service.deleteDonation(ORG_ID, DONATION_ID, USER_ID);

      expect(mockRepo.softDelete).toHaveBeenCalledWith(DONATION_ID, USER_ID);
      expect(mockBus.publish).toHaveBeenCalledWith(
        'donation.deleted',
        expect.objectContaining({
          donationId: DONATION_ID,
        })
      );
    });

    it('throws NotFoundError when softDelete returns false', async () => {
      mockExecuteTakeFirst.mockResolvedValueOnce(mockDonation); // getDonation succeeds
      mockRepo.softDelete.mockResolvedValueOnce(false);

      await expect(service.deleteDonation(ORG_ID, DONATION_ID, USER_ID)).rejects.toThrow(
        NotFoundError
      );
    });
  });
});
