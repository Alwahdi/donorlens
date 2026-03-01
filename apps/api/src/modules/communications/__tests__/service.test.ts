import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CommunicationService } from '../service.js';
import { NotFoundError, BadRequestError } from '../../../infrastructure/errors/index.js';

vi.mock('../repositories/email-campaign.repository.js', () => ({
  emailCampaignRepository: {
    findPaginated: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  EmailCampaignRepository: class {},
}));

vi.mock('../repositories/campaign-send.repository.js', () => ({
  campaignSendRepository: {
    createMany: vi.fn(),
    findByContactAndOrg: vi.fn(),
  },
  CampaignSendRepository: class {},
}));

vi.mock('../repositories/communication-prefs.repository.js', () => ({
  communicationPrefsRepository: {
    getOptedOutContactIds: vi.fn(),
  },
  CommunicationPrefsRepository: class {},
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

vi.mock('../../../infrastructure/jobs/queues.js', () => ({
  queues: { emails: { add: vi.fn() } },
}));

vi.mock('../../../infrastructure/database/kysely.js', () => ({
  db: {
    selectFrom: vi.fn(() => ({
      innerJoin: vi.fn(() => ({
        where: vi.fn(() => ({
          where: vi.fn(() => ({
            select: vi.fn(() => ({
              execute: vi.fn().mockResolvedValue([]),
            })),
          })),
        })),
      })),
    })),
  },
}));

import { emailCampaignRepository } from '../repositories/email-campaign.repository.js';
import { campaignSendRepository } from '../repositories/campaign-send.repository.js';
import { communicationPrefsRepository } from '../repositories/communication-prefs.repository.js';
import { cache } from '../../../infrastructure/cache/redis.js';
import { eventBus } from '../../../infrastructure/events/bus.js';

const mockCampaignRepo = emailCampaignRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockSendRepo = campaignSendRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockPrefsRepo = communicationPrefsRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockCache = cache as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockBus = eventBus as unknown as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'org-test-123';
const USER_ID = 'user-test-456';
const CAMPAIGN_ID = 'campaign-test-789';

const mockCampaign = {
  id: CAMPAIGN_ID,
  organizationId: ORG_ID,
  name: 'Spring Appeal',
  subject: 'Your support matters',
  htmlContent: '<p>Hello</p>',
  status: 'draft',
  recipientCount: 0,
  sentCount: 0,
  openCount: 0,
  clickCount: 0,
  bounceCount: 0,
  unsubscribeCount: 0,
};

describe('CommunicationService', () => {
  let service: CommunicationService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new CommunicationService(
      emailCampaignRepository as any,
      campaignSendRepository as any,
      communicationPrefsRepository as any
    );
  });

  describe('listCampaigns', () => {
    it('caches results with 2-minute TTL', async () => {
      const page = { data: [mockCampaign], pagination: { total: 1, page: 1, limit: 20 } };
      mockCache.getOrSet.mockResolvedValueOnce(page);

      await service.listCampaigns(ORG_ID, { page: 1, limit: 20 });

      expect(mockCache.getOrSet).toHaveBeenCalledWith(
        expect.stringContaining(`campaigns:email:${ORG_ID}`),
        expect.any(Function),
        120
      );
    });

    it('delegates to repository via cache factory', async () => {
      const page = { data: [], pagination: { total: 0, page: 1, limit: 20 } };
      mockCache.getOrSet.mockImplementation(async (_key: string, factory: () => Promise<any>) => factory());
      mockCampaignRepo.findPaginated.mockResolvedValueOnce(page);

      const result = await service.listCampaigns(ORG_ID, { page: 1, limit: 20 });

      expect(mockCampaignRepo.findPaginated).toHaveBeenCalledWith(ORG_ID, { page: 1, limit: 20 });
      expect(result).toEqual(page);
    });
  });

  describe('getCampaign', () => {
    it('returns campaign when found and belongs to org', async () => {
      mockCampaignRepo.findById.mockResolvedValueOnce(mockCampaign);
      const result = await service.getCampaign(ORG_ID, CAMPAIGN_ID);
      expect(result).toEqual(mockCampaign);
    });

    it('throws NotFoundError when campaign does not exist', async () => {
      mockCampaignRepo.findById.mockResolvedValueOnce(null);
      await expect(service.getCampaign(ORG_ID, CAMPAIGN_ID)).rejects.toThrow(NotFoundError);
    });

    it('throws NotFoundError when campaign belongs to another org', async () => {
      mockCampaignRepo.findById.mockResolvedValueOnce({ ...mockCampaign, organizationId: 'other-org' });
      await expect(service.getCampaign(ORG_ID, CAMPAIGN_ID)).rejects.toThrow(NotFoundError);
    });
  });

  describe('createCampaign', () => {
    it('creates campaign and publishes event', async () => {
      const input = { name: 'Test', subject: 'Hello', html_content: '<p>Hi</p>' };
      mockCampaignRepo.create.mockResolvedValueOnce({ ...mockCampaign, ...input });

      await service.createCampaign(ORG_ID, input as any, USER_ID);

      expect(mockCampaignRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          organization_id: ORG_ID,
          created_by: USER_ID,
        })
      );
      expect(mockBus.publish).toHaveBeenCalledWith(
        'communication.campaign_created',
        expect.objectContaining({ campaignId: CAMPAIGN_ID, organizationId: ORG_ID })
      );
    });

    it('invalidates list cache after creation', async () => {
      mockCampaignRepo.create.mockResolvedValueOnce(mockCampaign);
      await service.createCampaign(ORG_ID, {} as any, USER_ID);
      expect(mockCache.deletePattern).toHaveBeenCalledWith(`campaigns:email:${ORG_ID}:*`);
    });
  });

  describe('updateCampaign', () => {
    it('updates draft campaign successfully', async () => {
      mockCampaignRepo.findById.mockResolvedValueOnce(mockCampaign);
      mockCampaignRepo.update.mockResolvedValueOnce({ ...mockCampaign, name: 'Updated' });

      const result = await service.updateCampaign(ORG_ID, CAMPAIGN_ID, { name: 'Updated' } as any, USER_ID);

      expect(result.name).toBe('Updated');
      expect(mockBus.publish).toHaveBeenCalledWith(
        'communication.campaign_updated',
        expect.objectContaining({ campaignId: CAMPAIGN_ID })
      );
    });

    it('throws BadRequestError when campaign is sent', async () => {
      mockCampaignRepo.findById.mockResolvedValueOnce({ ...mockCampaign, status: 'sent' });
      await expect(
        service.updateCampaign(ORG_ID, CAMPAIGN_ID, { name: 'X' } as any, USER_ID)
      ).rejects.toThrow(BadRequestError);
    });

    it('throws BadRequestError when campaign is sending', async () => {
      mockCampaignRepo.findById.mockResolvedValueOnce({ ...mockCampaign, status: 'sending' });
      await expect(
        service.updateCampaign(ORG_ID, CAMPAIGN_ID, { name: 'X' } as any, USER_ID)
      ).rejects.toThrow(BadRequestError);
    });

    it('allows updating scheduled campaigns', async () => {
      mockCampaignRepo.findById.mockResolvedValueOnce({ ...mockCampaign, status: 'scheduled' });
      mockCampaignRepo.update.mockResolvedValueOnce({ ...mockCampaign, status: 'scheduled', name: 'Updated' });

      const result = await service.updateCampaign(ORG_ID, CAMPAIGN_ID, { name: 'Updated' } as any, USER_ID);
      expect(result.name).toBe('Updated');
    });
  });

  describe('deleteCampaign', () => {
    it('deletes campaign and publishes event', async () => {
      mockCampaignRepo.findById.mockResolvedValueOnce(mockCampaign);
      mockCampaignRepo.delete.mockResolvedValueOnce(true);

      await service.deleteCampaign(ORG_ID, CAMPAIGN_ID, USER_ID);

      expect(mockCampaignRepo.delete).toHaveBeenCalledWith(CAMPAIGN_ID);
      expect(mockBus.publish).toHaveBeenCalledWith(
        'communication.campaign_deleted',
        expect.objectContaining({ campaignId: CAMPAIGN_ID })
      );
    });

    it('throws BadRequestError when campaign is sending', async () => {
      mockCampaignRepo.findById.mockResolvedValueOnce({ ...mockCampaign, status: 'sending' });
      await expect(service.deleteCampaign(ORG_ID, CAMPAIGN_ID, USER_ID)).rejects.toThrow(BadRequestError);
    });

    it('throws NotFoundError when delete returns false', async () => {
      mockCampaignRepo.findById.mockResolvedValueOnce(mockCampaign);
      mockCampaignRepo.delete.mockResolvedValueOnce(false);
      await expect(service.deleteCampaign(ORG_ID, CAMPAIGN_ID, USER_ID)).rejects.toThrow(NotFoundError);
    });
  });

  describe('sendCampaign', () => {
    it('throws BadRequestError when campaign is already sent', async () => {
      mockCampaignRepo.findById.mockResolvedValueOnce({ ...mockCampaign, status: 'sent' });
      await expect(service.sendCampaign(ORG_ID, CAMPAIGN_ID, USER_ID)).rejects.toThrow(BadRequestError);
    });

    it('throws BadRequestError when campaign has no segment', async () => {
      mockCampaignRepo.findById.mockResolvedValueOnce({ ...mockCampaign, segmentId: null });
      await expect(service.sendCampaign(ORG_ID, CAMPAIGN_ID, USER_ID)).rejects.toThrow(BadRequestError);
    });
  });

  describe('getCampaignStats', () => {
    it('returns computed stats with rates', async () => {
      const campaignWithStats = {
        ...mockCampaign,
        recipientCount: 100,
        sentCount: 90,
        openCount: 45,
        clickCount: 18,
        bounceCount: 5,
        unsubscribeCount: 2,
      };
      mockCampaignRepo.findById.mockResolvedValueOnce(campaignWithStats);

      const stats = await service.getCampaignStats(ORG_ID, CAMPAIGN_ID);

      expect(stats.recipientCount).toBe(100);
      expect(stats.openRate).toBe(50);
      expect(stats.clickRate).toBe(20);
      expect(stats.bounceRate).toBeCloseTo(5.56, 1);
    });

    it('returns zero rates when no sends', async () => {
      mockCampaignRepo.findById.mockResolvedValueOnce(mockCampaign);
      const stats = await service.getCampaignStats(ORG_ID, CAMPAIGN_ID);
      expect(stats.openRate).toBe(0);
      expect(stats.clickRate).toBe(0);
      expect(stats.bounceRate).toBe(0);
    });
  });

  describe('getContactCommunications', () => {
    it('delegates to send repository', async () => {
      const sends = [{ id: 'send-1', campaignId: CAMPAIGN_ID, status: 'delivered' }];
      mockSendRepo.findByContactAndOrg.mockResolvedValueOnce(sends);

      const result = await service.getContactCommunications(ORG_ID, 'contact-1');

      expect(mockSendRepo.findByContactAndOrg).toHaveBeenCalledWith('contact-1', ORG_ID);
      expect(result).toEqual(sends);
    });
  });
});
