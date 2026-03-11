import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../repository.js', () => ({
  taxReceiptRepository: {
    getSettings: vi.fn(),
    upsertSettings: vi.fn(),
    getDonationsForDonorYear: vi.fn(),
    getNextReceiptNumber: vi.fn(),
    createLogEntry: vi.fn(),
    getDonorsForYear: vi.fn(),
    getBatchStatus: vi.fn(),
    findLogEntries: vi.fn(),
  },
  TaxReceiptRepository: class {},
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
}));

const mockDbSelectFrom = vi.fn();
vi.mock('../../../infrastructure/database/kysely.js', () => ({
  db: {
    selectFrom: (...args: any[]) => mockDbSelectFrom(...args),
    insertInto: vi.fn(),
  },
}));

import { TaxReceiptService } from '../service.js';
import { taxReceiptRepository } from '../repository.js';

const mockRepo = taxReceiptRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'org-1';
const USER_ID = 'user-1';
const CONTACT_ID = 'contact-1';

describe('TaxReceiptService', () => {
  let service: TaxReceiptService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new TaxReceiptService(taxReceiptRepository as any);
  });

  describe('getSettings', () => {
    it('delegates to repository', async () => {
      mockRepo.getSettings.mockResolvedValue({ fiscalYearEnd: 'december' });
      const result = await service.getSettings(ORG_ID);
      expect(result).toEqual({ fiscalYearEnd: 'december' });
    });
  });

  describe('updateSettings', () => {
    it('converts camelCase to snake_case keys', async () => {
      mockRepo.upsertSettings.mockResolvedValue({ fiscal_year_end: 'march' });
      await service.updateSettings(ORG_ID, { fiscalYearEnd: 'march' } as any);
      expect(mockRepo.upsertSettings).toHaveBeenCalledWith(
        ORG_ID,
        expect.objectContaining({ fiscal_year_end: 'march' })
      );
    });

    it('skips undefined values', async () => {
      mockRepo.upsertSettings.mockResolvedValue({});
      await service.updateSettings(ORG_ID, { fiscalYearEnd: undefined, orgName: 'Test' } as any);
      expect(mockRepo.upsertSettings).toHaveBeenCalledWith(ORG_ID, { org_name: 'Test' });
    });
  });

  describe('getYearEndPreview', () => {
    it('returns preview with donations summed', async () => {
      const mockChain = {
        select: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        executeTakeFirst: vi
          .fn()
          .mockResolvedValue({
            id: CONTACT_ID,
            first_name: 'Jane',
            last_name: 'Doe',
            email: 'jane@ex.com',
          }),
      };
      mockDbSelectFrom.mockReturnValue(mockChain);

      mockRepo.getDonationsForDonorYear.mockResolvedValue([
        { id: 'd1', amount: 100, date: '2025-06-01' },
        { id: 'd2', amount: 200, date: '2025-12-01' },
      ]);

      const result = await service.getYearEndPreview(ORG_ID, 2025, CONTACT_ID);

      expect(result.totalGiven).toBe(300);
      expect(result.giftCount).toBe(2);
      expect(result.fiscalYear).toBe(2025);
    });

    it('throws when contact not found', async () => {
      const mockChain = {
        select: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        executeTakeFirst: vi.fn().mockResolvedValue(null),
      };
      mockDbSelectFrom.mockReturnValue(mockChain);

      await expect(service.getYearEndPreview(ORG_ID, 2025, CONTACT_ID)).rejects.toThrow(
        'Contact not found'
      );
    });
  });

  describe('generateYearEndPdf', () => {
    it('creates log entry and returns receipt data', async () => {
      const mockChain = {
        select: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        executeTakeFirst: vi
          .fn()
          .mockResolvedValue({
            id: CONTACT_ID,
            first_name: 'Jane',
            last_name: 'Doe',
            email: 'jane@ex.com',
          }),
      };
      mockDbSelectFrom.mockReturnValue(mockChain);

      mockRepo.getDonationsForDonorYear.mockResolvedValue([
        { id: 'd1', amount: 100, date: '2025-06-01' },
      ]);
      mockRepo.getSettings.mockResolvedValue({});
      mockRepo.getNextReceiptNumber.mockResolvedValue('REC-2025-001');
      mockRepo.createLogEntry.mockResolvedValue(undefined);

      const result = await service.generateYearEndPdf(ORG_ID, 2025, CONTACT_ID, USER_ID);

      expect(result.receiptNumber).toBe('REC-2025-001');
      expect(mockRepo.createLogEntry).toHaveBeenCalledWith(
        expect.objectContaining({
          receipt_type: 'year_end',
          fiscal_year: 2025,
          status: 'generated',
        })
      );
    });
  });

  describe('sendYearEndReceipt', () => {
    it('sends receipt to contact email', async () => {
      const mockChain = {
        select: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        executeTakeFirst: vi
          .fn()
          .mockResolvedValue({
            id: CONTACT_ID,
            first_name: 'Jane',
            last_name: 'Doe',
            email: 'jane@ex.com',
          }),
      };
      mockDbSelectFrom.mockReturnValue(mockChain);

      mockRepo.getDonationsForDonorYear.mockResolvedValue([
        { id: 'd1', amount: 100, date: '2025-06-01' },
      ]);
      mockRepo.getNextReceiptNumber.mockResolvedValue('REC-2025-002');
      mockRepo.createLogEntry.mockResolvedValue(undefined);

      const result = await service.sendYearEndReceipt(ORG_ID, 2025, CONTACT_ID, USER_ID);

      expect(result.sentTo).toBe('jane@ex.com');
      expect(result.receiptNumber).toBe('REC-2025-002');
    });

    it('throws when contact has no email', async () => {
      const mockChain = {
        select: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        executeTakeFirst: vi
          .fn()
          .mockResolvedValue({ id: CONTACT_ID, first_name: 'Jane', last_name: 'Doe', email: null }),
      };
      mockDbSelectFrom.mockReturnValue(mockChain);

      mockRepo.getDonationsForDonorYear.mockResolvedValue([]);

      await expect(service.sendYearEndReceipt(ORG_ID, 2025, CONTACT_ID, USER_ID)).rejects.toThrow(
        'no email'
      );
    });
  });

  describe('batchGenerate', () => {
    it('generates receipts for all donors', async () => {
      mockRepo.getDonorsForYear.mockResolvedValue([
        { contact_id: 'c1', total_given: 500, gift_count: 3, email: 'c1@ex.com' },
        { contact_id: 'c2', total_given: 200, gift_count: 1 },
      ]);
      mockRepo.getNextReceiptNumber.mockResolvedValue('REC-001');
      mockRepo.createLogEntry.mockResolvedValue(undefined);

      const result = await service.batchGenerate(ORG_ID, 2025, {} as any, USER_ID);

      expect(result.totalDonors).toBe(2);
      expect(result.batchId).toBeDefined();
      expect(mockRepo.createLogEntry).toHaveBeenCalledTimes(2);
    });

    it('filters by contactIds when provided', async () => {
      mockRepo.getDonorsForYear.mockResolvedValue([
        { contact_id: 'c1', total_given: 500, gift_count: 3 },
        { contact_id: 'c2', total_given: 200, gift_count: 1 },
      ]);
      mockRepo.getNextReceiptNumber.mockResolvedValue('REC-001');
      mockRepo.createLogEntry.mockResolvedValue(undefined);

      const result = await service.batchGenerate(
        ORG_ID,
        2025,
        { contactIds: ['c1'] } as any,
        USER_ID
      );

      expect(result.totalDonors).toBe(1);
    });

    it('logs errors for failed receipts', async () => {
      mockRepo.getDonorsForYear.mockResolvedValue([
        { contact_id: 'c1', total_given: 500, gift_count: 3 },
      ]);
      mockRepo.getNextReceiptNumber.mockRejectedValueOnce(new Error('DB error'));
      mockRepo.createLogEntry.mockResolvedValue(undefined);

      await service.batchGenerate(ORG_ID, 2025, {} as any, USER_ID);

      expect(mockRepo.createLogEntry).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'failed', error_message: 'DB error' })
      );
    });
  });

  describe('getBatchStatus', () => {
    it('delegates to repository', async () => {
      mockRepo.getBatchStatus.mockResolvedValue({ generated: 5, sent: 3 });
      const result = await service.getBatchStatus(ORG_ID, 'batch-1');
      expect(result).toEqual({ generated: 5, sent: 3 });
    });
  });

  describe('getReceiptLog', () => {
    it('delegates to repository', async () => {
      mockRepo.findLogEntries.mockResolvedValue({ data: [], pagination: {} });
      await service.getReceiptLog(ORG_ID, { page: 1, limit: 20 } as any);
      expect(mockRepo.findLogEntries).toHaveBeenCalledWith(ORG_ID, { page: 1, limit: 20 });
    });
  });

  describe('generateIndividualPdf', () => {
    it('generates receipt for individual donation', async () => {
      const mockChain = {
        leftJoin: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        executeTakeFirst: vi
          .fn()
          .mockResolvedValue({
            id: 'd1',
            amount: 100,
            date: '2025-06-15',
            contact_id: 'c1',
            receipt_number: 'REC-100',
            first_name: 'Jane',
            last_name: 'Doe',
            email: 'jane@ex.com',
          }),
      };
      mockDbSelectFrom.mockReturnValue(mockChain);

      mockRepo.createLogEntry.mockResolvedValue(undefined);

      const result = await service.generateIndividualPdf(ORG_ID, 'd1', USER_ID);

      expect(result.receiptNumber).toBe('REC-100');
      expect(mockRepo.createLogEntry).toHaveBeenCalledWith(
        expect.objectContaining({ receipt_type: 'individual' })
      );
    });

    it('throws when donation not found', async () => {
      const mockChain = {
        leftJoin: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        executeTakeFirst: vi.fn().mockResolvedValue(null),
      };
      mockDbSelectFrom.mockReturnValue(mockChain);

      await expect(service.generateIndividualPdf(ORG_ID, 'd-bad', USER_ID)).rejects.toThrow(
        'Donation not found'
      );
    });
  });

  describe('sendIndividualReceipt', () => {
    it('sends receipt to donor email', async () => {
      const mockChain = {
        leftJoin: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        executeTakeFirst: vi
          .fn()
          .mockResolvedValue({
            id: 'd1',
            amount: 100,
            date: '2025-06-15',
            contact_id: 'c1',
            receipt_number: 'REC-100',
            email: 'donor@ex.com',
          }),
      };
      mockDbSelectFrom.mockReturnValue(mockChain);
      mockRepo.createLogEntry.mockResolvedValue(undefined);

      const result = await service.sendIndividualReceipt(ORG_ID, 'd1', USER_ID);

      expect(result.sentTo).toBe('donor@ex.com');
    });

    it('throws when donor has no email', async () => {
      const mockChain = {
        leftJoin: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        executeTakeFirst: vi
          .fn()
          .mockResolvedValue({
            id: 'd1',
            amount: 100,
            date: '2025-06-15',
            contact_id: 'c1',
            email: null,
          }),
      };
      mockDbSelectFrom.mockReturnValue(mockChain);
      mockRepo.createLogEntry.mockResolvedValue(undefined);

      await expect(service.sendIndividualReceipt(ORG_ID, 'd1', USER_ID)).rejects.toThrow(
        'no email'
      );
    });
  });
});
