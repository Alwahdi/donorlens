import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../repository.js', () => ({
  matchingGiftRepository: {
    searchCompanies: vi.fn(),
    getCompanyById: vi.fn(),
    findRequests: vi.fn(),
    getRequestById: vi.fn(),
    getRequestByDonationId: vi.fn(),
    createRequest: vi.fn(),
    updateRequest: vi.fn(),
    getStats: vi.fn(),
    createCompany: vi.fn(),
    updateCompany: vi.fn(),
    listCompanies: vi.fn(),
  },
  MatchingGiftRepository: class {},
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

const mockDbChain = {
  select: vi.fn().mockReturnThis(),
  where: vi.fn().mockReturnThis(),
  executeTakeFirst: vi.fn(),
  values: vi.fn().mockReturnThis(),
  returningAll: vi.fn().mockReturnThis(),
  executeTakeFirstOrThrow: vi.fn(),
};
vi.mock('../../../infrastructure/database/kysely.js', () => ({
  db: { selectFrom: vi.fn(() => mockDbChain), insertInto: vi.fn(() => mockDbChain) },
}));

import { MatchingGiftService } from '../service.js';
import { matchingGiftRepository } from '../repository.js';
import { cache } from '../../../infrastructure/cache/redis.js';

const mockRepo = matchingGiftRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockCache = cache as unknown as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'org-1';
const USER_ID = 'user-1';
const REQUEST_ID = 'req-1';

const mockCompany = { id: 'comp-1', name: 'Acme Corp', matchRatio: 1, maxAmount: null };
const mockRequest = {
  id: REQUEST_ID,
  organizationId: ORG_ID,
  status: 'pending',
  contactId: 'c1',
  donationId: 'd1',
  companyName: 'Acme Corp',
};

describe('MatchingGiftService', () => {
  let service: MatchingGiftService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new MatchingGiftService(matchingGiftRepository as any);
  });

  describe('searchCompanies', () => {
    it('uses cache', async () => {
      mockCache.getOrSet.mockResolvedValue([mockCompany]);
      const result = await service.searchCompanies('Acme', 10);
      expect(mockCache.getOrSet).toHaveBeenCalledWith(
        'mgc:search:Acme:10',
        expect.any(Function),
        300
      );
      expect(result).toHaveLength(1);
    });
  });

  describe('getCompany', () => {
    it('returns company when found', async () => {
      mockRepo.getCompanyById.mockResolvedValue(mockCompany);
      const result = await service.getCompany('comp-1');
      expect(result).toEqual(mockCompany);
    });

    it('throws when not found', async () => {
      mockRepo.getCompanyById.mockResolvedValue(null);
      await expect(service.getCompany('bad')).rejects.toThrow('Company not found');
    });
  });

  describe('listRequests', () => {
    it('delegates to repository', async () => {
      mockRepo.findRequests.mockResolvedValue({ data: [], pagination: {} });
      await service.listRequests(ORG_ID, { page: 1 } as any);
      expect(mockRepo.findRequests).toHaveBeenCalledWith(ORG_ID, { page: 1 });
    });
  });

  describe('getRequest', () => {
    it('returns request when found', async () => {
      mockRepo.getRequestById.mockResolvedValue(mockRequest);
      const result = await service.getRequest(ORG_ID, REQUEST_ID);
      expect(result).toEqual(mockRequest);
    });

    it('throws when not found', async () => {
      mockRepo.getRequestById.mockResolvedValue(null);
      await expect(service.getRequest(ORG_ID, REQUEST_ID)).rejects.toThrow(
        'Match request not found'
      );
    });
  });

  describe('createMatchRequest', () => {
    it('creates request with estimated amount', async () => {
      mockDbChain.executeTakeFirst.mockResolvedValue({ id: 'd1', amount: 1000, contact_id: 'c1' });
      mockRepo.getRequestByDonationId.mockResolvedValue(null);
      mockRepo.getCompanyById.mockResolvedValue(mockCompany);
      mockRepo.createRequest.mockResolvedValue({ id: 'req-new' });
      mockCache.delete.mockReturnValue(undefined);

      const result = await service.createMatchRequest(
        ORG_ID,
        { donationId: 'd1', companyId: 'comp-1' } as any,
        USER_ID
      );

      expect(mockRepo.createRequest).toHaveBeenCalledWith(
        expect.objectContaining({ estimated_amount: 1000 })
      );
    });

    it('throws when donation not found', async () => {
      mockDbChain.executeTakeFirst.mockResolvedValue(null);
      await expect(
        service.createMatchRequest(
          ORG_ID,
          { donationId: 'd1', companyId: 'comp-1' } as any,
          USER_ID
        )
      ).rejects.toThrow('Donation not found');
    });

    it('throws when duplicate request exists', async () => {
      mockDbChain.executeTakeFirst.mockResolvedValue({ id: 'd1', amount: 1000 });
      mockRepo.getRequestByDonationId.mockResolvedValue({ id: 'existing' });
      await expect(
        service.createMatchRequest(
          ORG_ID,
          { donationId: 'd1', companyId: 'comp-1' } as any,
          USER_ID
        )
      ).rejects.toThrow('already exists');
    });

    it('caps amount at company maxAmount', async () => {
      mockDbChain.executeTakeFirst.mockResolvedValue({ id: 'd1', amount: 10000, contact_id: 'c1' });
      mockRepo.getRequestByDonationId.mockResolvedValue(null);
      mockRepo.getCompanyById.mockResolvedValue({ ...mockCompany, maxAmount: 500 });
      mockRepo.createRequest.mockResolvedValue({ id: 'req-new' });
      mockCache.delete.mockReturnValue(undefined);

      await service.createMatchRequest(
        ORG_ID,
        { donationId: 'd1', companyId: 'comp-1' } as any,
        USER_ID
      );

      expect(mockRepo.createRequest).toHaveBeenCalledWith(
        expect.objectContaining({ estimated_amount: 500 })
      );
    });
  });

  describe('updateMatchRequestStatus', () => {
    it('updates status with timestamp', async () => {
      mockRepo.getRequestById.mockResolvedValue(mockRequest);
      mockRepo.updateRequest.mockResolvedValue({ ...mockRequest, status: 'submitted' });
      mockCache.delete.mockReturnValue(undefined);

      await service.updateMatchRequestStatus(
        ORG_ID,
        REQUEST_ID,
        { status: 'submitted' } as any,
        USER_ID
      );

      expect(mockRepo.updateRequest).toHaveBeenCalledWith(
        REQUEST_ID,
        expect.objectContaining({ status: 'submitted', submitted_at: expect.any(Date) })
      );
    });

    it('throws when request not found', async () => {
      mockRepo.getRequestById.mockResolvedValue(null);
      await expect(
        service.updateMatchRequestStatus(
          ORG_ID,
          REQUEST_ID,
          { status: 'submitted' } as any,
          USER_ID
        )
      ).rejects.toThrow('not found');
    });

    it('throws for received request', async () => {
      mockRepo.getRequestById.mockResolvedValue({ ...mockRequest, status: 'received' });
      await expect(
        service.updateMatchRequestStatus(
          ORG_ID,
          REQUEST_ID,
          { status: 'submitted' } as any,
          USER_ID
        )
      ).rejects.toThrow('received');
    });

    it('throws for denied→non-submitted transition', async () => {
      mockRepo.getRequestById.mockResolvedValue({ ...mockRequest, status: 'denied' });
      await expect(
        service.updateMatchRequestStatus(ORG_ID, REQUEST_ID, { status: 'approved' } as any, USER_ID)
      ).rejects.toThrow('resubmitted');
    });
  });

  describe('recordMatchReceived', () => {
    it('creates linked donation and updates request', async () => {
      mockRepo.getRequestById
        .mockResolvedValueOnce(mockRequest)
        .mockResolvedValueOnce({ ...mockRequest, status: 'received' });
      mockDbChain.executeTakeFirstOrThrow.mockResolvedValue({ id: 'matched-d1' });
      mockRepo.updateRequest.mockResolvedValue(undefined);
      mockCache.delete.mockReturnValue(undefined);

      const result = await service.recordMatchReceived(
        ORG_ID,
        REQUEST_ID,
        { receivedAmount: 1000 } as any,
        USER_ID
      );

      expect(mockRepo.updateRequest).toHaveBeenCalledWith(
        REQUEST_ID,
        expect.objectContaining({ status: 'received', received_amount: 1000 })
      );
    });

    it('throws for already received', async () => {
      mockRepo.getRequestById.mockResolvedValue({ ...mockRequest, status: 'received' });
      await expect(
        service.recordMatchReceived(ORG_ID, REQUEST_ID, { receivedAmount: 500 } as any, USER_ID)
      ).rejects.toThrow('already recorded');
    });
  });

  describe('getStats', () => {
    it('computes conversion rate', async () => {
      mockCache.getOrSet.mockImplementation(async (_k: string, fn: () => Promise<any>) => fn());
      mockRepo.getStats.mockResolvedValue({
        total_pending: 5,
        total_pending_amount: 5000,
        total_received: 3,
        total_received_amount: 3000,
        total_estimated_amount: 8000,
        topCompanies: [],
      });
      const result = await service.getStats(ORG_ID);
      expect(result.conversionRate).toBe(37.5);
    });

    it('returns zeros when null', async () => {
      mockCache.getOrSet.mockImplementation(async (_k: string, fn: () => Promise<any>) => fn());
      mockRepo.getStats.mockResolvedValue(null);
      const result = await service.getStats(ORG_ID);
      expect(result.totalPending).toBe(0);
      expect(result.conversionRate).toBe(0);
    });
  });

  describe('admin company management', () => {
    it('adminCreateCompany maps fields', async () => {
      mockRepo.createCompany.mockResolvedValue({ id: 'comp-new' });
      await service.adminCreateCompany({
        name: 'New Co',
        matchRatio: 2,
        verificationRequired: true,
      } as any);
      expect(mockRepo.createCompany).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'New Co', match_ratio: 2 })
      );
    });

    it('adminUpdateCompany maps fields', async () => {
      mockRepo.updateCompany.mockResolvedValue({ id: 'comp-1' });
      await service.adminUpdateCompany('comp-1', { name: 'Updated', matchRatio: 1.5 } as any);
      expect(mockRepo.updateCompany).toHaveBeenCalledWith(
        'comp-1',
        expect.objectContaining({ name: 'Updated', match_ratio: 1.5 })
      );
    });

    it('adminListCompanies uses defaults', async () => {
      mockRepo.listCompanies.mockResolvedValue({ data: [] });
      await service.adminListCompanies();
      expect(mockRepo.listCompanies).toHaveBeenCalledWith(1, 50);
    });

    it('adminListCompanies accepts custom page and limit', async () => {
      mockRepo.listCompanies.mockResolvedValue({ data: [] });
      await service.adminListCompanies(3, 25);
      expect(mockRepo.listCompanies).toHaveBeenCalledWith(3, 25);
    });

    it('adminUpdateCompany maps all optional fields', async () => {
      mockRepo.updateCompany.mockResolvedValue({ id: 'comp-1' });
      await service.adminUpdateCompany('comp-1', {
        name: 'Updated Co',
        domain: 'updated.com',
        matchRatio: 2,
        minAmount: 50,
        maxAmount: 5000,
        annualMax: 50000,
        eligibilityNotes: 'Full-time employees only',
        submissionUrl: 'https://submit.example.com',
        verificationRequired: true,
        isActive: false,
      } as any);
      expect(mockRepo.updateCompany).toHaveBeenCalledWith(
        'comp-1',
        expect.objectContaining({
          name: 'Updated Co',
          domain: 'updated.com',
          match_ratio: 2,
          min_amount: 50,
          max_amount: 5000,
          annual_max: 50000,
          eligibility_notes: 'Full-time employees only',
          submission_url: 'https://submit.example.com',
          verification_required: true,
          is_active: false,
        })
      );
    });

    it('adminCreateCompany maps null optional fields', async () => {
      mockRepo.createCompany.mockResolvedValue({ id: 'comp-new' });
      await service.adminCreateCompany({
        name: 'Minimal Co',
        matchRatio: 1,
        verificationRequired: false,
      } as any);
      expect(mockRepo.createCompany).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Minimal Co',
          domain: null,
          match_ratio: 1,
          min_amount: 0,
          max_amount: null,
          annual_max: null,
          eligibility_notes: null,
          submission_url: null,
          verification_required: false,
        })
      );
    });
  });

  describe('updateMatchRequestStatus - additional', () => {
    it('sets approved_at for approved status', async () => {
      mockRepo.getRequestById.mockResolvedValue(mockRequest);
      mockRepo.updateRequest.mockResolvedValue({ ...mockRequest, status: 'approved' });
      mockCache.delete.mockReturnValue(undefined);

      await service.updateMatchRequestStatus(
        ORG_ID,
        REQUEST_ID,
        { status: 'approved' } as any,
        USER_ID
      );

      expect(mockRepo.updateRequest).toHaveBeenCalledWith(
        REQUEST_ID,
        expect.objectContaining({
          status: 'approved',
          approved_at: expect.any(Date),
          updated_by: USER_ID,
        })
      );
    });

    it('sets denied_at and denied_reason for denied status', async () => {
      mockRepo.getRequestById.mockResolvedValue(mockRequest);
      mockRepo.updateRequest.mockResolvedValue({ ...mockRequest, status: 'denied' });
      mockCache.delete.mockReturnValue(undefined);

      await service.updateMatchRequestStatus(
        ORG_ID,
        REQUEST_ID,
        { status: 'denied', deniedReason: 'Not eligible' } as any,
        USER_ID
      );

      expect(mockRepo.updateRequest).toHaveBeenCalledWith(
        REQUEST_ID,
        expect.objectContaining({
          status: 'denied',
          denied_at: expect.any(Date),
          denied_reason: 'Not eligible',
        })
      );
    });

    it('allows denied→submitted transition', async () => {
      mockRepo.getRequestById.mockResolvedValue({ ...mockRequest, status: 'denied' });
      mockRepo.updateRequest.mockResolvedValue({ ...mockRequest, status: 'submitted' });
      mockCache.delete.mockReturnValue(undefined);

      await expect(
        service.updateMatchRequestStatus(
          ORG_ID,
          REQUEST_ID,
          { status: 'submitted' } as any,
          USER_ID
        )
      ).resolves.toBeDefined();
    });

    it('includes notes when provided', async () => {
      mockRepo.getRequestById.mockResolvedValue(mockRequest);
      mockRepo.updateRequest.mockResolvedValue({ ...mockRequest, status: 'submitted' });
      mockCache.delete.mockReturnValue(undefined);

      await service.updateMatchRequestStatus(
        ORG_ID,
        REQUEST_ID,
        { status: 'submitted', notes: 'Follow up needed' } as any,
        USER_ID
      );

      expect(mockRepo.updateRequest).toHaveBeenCalledWith(
        REQUEST_ID,
        expect.objectContaining({ notes: 'Follow up needed' })
      );
    });

    it('invalidates cache after update', async () => {
      mockRepo.getRequestById.mockResolvedValue(mockRequest);
      mockRepo.updateRequest.mockResolvedValue({ ...mockRequest, status: 'submitted' });
      mockCache.delete.mockReturnValue(undefined);

      await service.updateMatchRequestStatus(
        ORG_ID,
        REQUEST_ID,
        { status: 'submitted' } as any,
        USER_ID
      );

      expect(mockCache.delete).toHaveBeenCalledWith(`mg:stats:${ORG_ID}`);
    });
  });

  describe('createMatchRequest - additional', () => {
    it('uses match ratio from company', async () => {
      mockDbChain.executeTakeFirst.mockResolvedValue({ id: 'd1', amount: 500, contact_id: 'c1' });
      mockRepo.getRequestByDonationId.mockResolvedValue(null);
      mockRepo.getCompanyById.mockResolvedValue({
        ...mockCompany,
        matchRatio: 2,
        maxAmount: null,
      });
      mockRepo.createRequest.mockResolvedValue({ id: 'req-new' });
      mockCache.delete.mockReturnValue(undefined);

      await service.createMatchRequest(
        ORG_ID,
        { donationId: 'd1', companyId: 'comp-1' } as any,
        USER_ID
      );

      expect(mockRepo.createRequest).toHaveBeenCalledWith(
        expect.objectContaining({ estimated_amount: 1000 })
      );
    });

    it('throws when company not found', async () => {
      mockDbChain.executeTakeFirst.mockResolvedValue({ id: 'd1', amount: 1000, contact_id: 'c1' });
      mockRepo.getRequestByDonationId.mockResolvedValue(null);
      mockRepo.getCompanyById.mockResolvedValue(null);

      await expect(
        service.createMatchRequest(ORG_ID, { donationId: 'd1', companyId: 'bad' } as any, USER_ID)
      ).rejects.toThrow('Company not found');
    });

    it('invalidates stats cache after creation', async () => {
      mockDbChain.executeTakeFirst.mockResolvedValue({ id: 'd1', amount: 100, contact_id: 'c1' });
      mockRepo.getRequestByDonationId.mockResolvedValue(null);
      mockRepo.getCompanyById.mockResolvedValue(mockCompany);
      mockRepo.createRequest.mockResolvedValue({ id: 'req-new' });
      mockCache.delete.mockReturnValue(undefined);

      await service.createMatchRequest(
        ORG_ID,
        { donationId: 'd1', companyId: 'comp-1' } as any,
        USER_ID
      );

      expect(mockCache.delete).toHaveBeenCalledWith(`mg:stats:${ORG_ID}`);
    });

    it('includes donorEmail when provided', async () => {
      mockDbChain.executeTakeFirst.mockResolvedValue({ id: 'd1', amount: 100, contact_id: 'c1' });
      mockRepo.getRequestByDonationId.mockResolvedValue(null);
      mockRepo.getCompanyById.mockResolvedValue(mockCompany);
      mockRepo.createRequest.mockResolvedValue({ id: 'req-new' });
      mockCache.delete.mockReturnValue(undefined);

      await service.createMatchRequest(
        ORG_ID,
        { donationId: 'd1', companyId: 'comp-1', donorEmail: 'john@example.com' } as any,
        USER_ID
      );

      expect(mockRepo.createRequest).toHaveBeenCalledWith(
        expect.objectContaining({ donor_email: 'john@example.com' })
      );
    });
  });

  describe('recordMatchReceived - additional', () => {
    it('throws when request not found', async () => {
      mockRepo.getRequestById.mockResolvedValue(null);
      await expect(
        service.recordMatchReceived(ORG_ID, REQUEST_ID, { receivedAmount: 500 } as any, USER_ID)
      ).rejects.toThrow('not found');
    });

    it('invalidates stats cache after recording', async () => {
      mockRepo.getRequestById
        .mockResolvedValueOnce(mockRequest)
        .mockResolvedValueOnce({ ...mockRequest, status: 'received' });
      mockDbChain.executeTakeFirstOrThrow.mockResolvedValue({ id: 'matched-d1' });
      mockRepo.updateRequest.mockResolvedValue(undefined);
      mockCache.delete.mockReturnValue(undefined);

      await service.recordMatchReceived(
        ORG_ID,
        REQUEST_ID,
        { receivedAmount: 500 } as any,
        USER_ID
      );

      expect(mockCache.delete).toHaveBeenCalledWith(`mg:stats:${ORG_ID}`);
    });
  });

  describe('getStats - additional', () => {
    it('computes 0% conversion when no processed requests', async () => {
      mockCache.getOrSet.mockImplementation(async (_k: string, fn: () => Promise<any>) => fn());
      mockRepo.getStats.mockResolvedValue({
        total_pending: 0,
        total_pending_amount: 0,
        total_received: 0,
        total_received_amount: 0,
        total_estimated_amount: 0,
        topCompanies: [],
      });
      const result = await service.getStats(ORG_ID);
      expect(result.conversionRate).toBe(0);
    });

    it('maps topCompanies correctly', async () => {
      mockCache.getOrSet.mockImplementation(async (_k: string, fn: () => Promise<any>) => fn());
      mockRepo.getStats.mockResolvedValue({
        total_pending: 2,
        total_pending_amount: 2000,
        total_received: 3,
        total_received_amount: 3000,
        total_estimated_amount: 5000,
        topCompanies: [{ company_name: 'Acme', request_count: 5, total_received: 3000 }],
      });
      const result = await service.getStats(ORG_ID);
      expect(result.topCompanies).toEqual([
        { companyName: 'Acme', requestCount: 5, totalReceived: 3000 },
      ]);
    });

    it('uses 300s cache TTL', async () => {
      mockCache.getOrSet.mockResolvedValue({});
      await service.getStats(ORG_ID);
      expect(mockCache.getOrSet).toHaveBeenCalledWith(
        `mg:stats:${ORG_ID}`,
        expect.any(Function),
        300
      );
    });
  });
});
