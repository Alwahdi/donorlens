import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockContactRepo = {
  findPaginated: vi.fn(),
  findById: vi.fn(),
  findByOrganization: vi.fn(),
  create: vi.fn(),
};

const mockCampaignRepo = {
  findByOrganization: vi.fn(),
};

const mockDonationRepo = {
  findByOrganization: vi.fn(),
  findPaginated: vi.fn(),
};

vi.mock('../../../modules/contacts/repositories/contact.repository.js', () => ({
  contactRepository: mockContactRepo,
}));

vi.mock('../../../modules/campaigns/repositories/campaign.repository.js', () => ({
  campaignRepository: mockCampaignRepo,
}));

vi.mock('../../../modules/donations/repositories/donation.repository.js', () => ({
  donationRepository: mockDonationRepo,
}));

vi.mock('../../../infrastructure/ai/providers/anthropic.js', () => ({
  anthropic: { complete: vi.fn() },
  default: {},
  AITool: class {},
}));

vi.mock('../../../infrastructure/env.js', () => ({
  env: { ANTHROPIC_API_KEY: '' },
}));

import { executeToolCall, CRM_TOOLS } from '../../../infrastructure/ai/agent-tools.js';

const ORG_ID = 'org-test-123';
const USER_ID = 'user-test-456';
const CTX = { organizationId: ORG_ID, userId: USER_ID };

const mockContact = {
  id: 'contact-1',
  organizationId: ORG_ID,
  firstName: 'Alice',
  lastName: 'Smith',
  email: 'alice@example.com',
  donorStatus: 'active',
  totalGiven: 5000,
  totalGifts: 10,
  lastGiftDate: '2025-12-01',
  tags: ['major', 'gala'],
};

describe('CRM_TOOLS', () => {
  it('defines 15 tools', () => {
    expect(CRM_TOOLS).toHaveLength(15);
  });

  it('each tool has name, description, and input_schema', () => {
    for (const tool of CRM_TOOLS) {
      expect(tool.name).toBeTruthy();
      expect(tool.description).toBeTruthy();
      expect(tool.input_schema.type).toBe('object');
    }
  });
});

describe('executeToolCall', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ── search_contacts ───────────────────────────────────────────────────────

  describe('search_contacts', () => {
    it('searches contacts with query and default limit', async () => {
      mockContactRepo.findPaginated.mockResolvedValue({ data: [mockContact] });
      const result = await executeToolCall('search_contacts', { query: 'alice' }, CTX);
      expect(mockContactRepo.findPaginated).toHaveBeenCalledWith(ORG_ID, {
        search: 'alice',
        limit: 10,
        page: 1,
      });
      expect(result).toEqual([mockContact]);
    });

    it('caps limit at 20', async () => {
      mockContactRepo.findPaginated.mockResolvedValue({ data: [] });
      await executeToolCall('search_contacts', { query: 'test', limit: 50 }, CTX);
      expect(mockContactRepo.findPaginated).toHaveBeenCalledWith(ORG_ID, {
        search: 'test',
        limit: 20,
        page: 1,
      });
    });
  });

  // ── get_contact_details ───────────────────────────────────────────────────

  describe('get_contact_details', () => {
    it('returns contact when found and belongs to org', async () => {
      mockContactRepo.findById.mockResolvedValue(mockContact);
      const result = await executeToolCall('get_contact_details', { contactId: 'contact-1' }, CTX);
      expect(result).toEqual(mockContact);
    });

    it('throws when contact not found', async () => {
      mockContactRepo.findById.mockResolvedValue(null);
      await expect(
        executeToolCall('get_contact_details', { contactId: 'bad-id' }, CTX)
      ).rejects.toThrow('Contact not found');
    });

    it('throws when contact belongs to different org', async () => {
      mockContactRepo.findById.mockResolvedValue({ ...mockContact, organizationId: 'other-org' });
      await expect(
        executeToolCall('get_contact_details', { contactId: 'contact-1' }, CTX)
      ).rejects.toThrow('Contact not found');
    });
  });

  // ── create_contact ────────────────────────────────────────────────────────

  describe('create_contact', () => {
    it('creates contact with correct data mapping', async () => {
      mockContactRepo.create.mockResolvedValue({ id: 'new-1' });
      const result = await executeToolCall(
        'create_contact',
        {
          firstName: 'Bob',
          lastName: 'Jones',
          email: 'bob@example.com',
          phone: '555-1234',
          tags: ['vip'],
        },
        CTX
      );
      expect(mockContactRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          organization_id: ORG_ID,
          first_name: 'Bob',
          last_name: 'Jones',
          email: 'bob@example.com',
        }),
        USER_ID
      );
      expect(result).toEqual({ id: 'new-1' });
    });
  });

  // ── get_donation_stats ────────────────────────────────────────────────────

  describe('get_donation_stats', () => {
    it('returns aggregated donation stats for organization', async () => {
      mockDonationRepo.findPaginated.mockResolvedValue({
        data: [
          { amount: 1000, contact_id: 'c1', date: '2026-01-01' },
          { amount: 2000, contact_id: 'c2', date: '2026-01-02' },
          { amount: 500, contact_id: 'c1', date: '2026-01-03' },
        ],
      });
      const result = (await executeToolCall(
        'get_donation_stats',
        { entityType: 'organization', entityId: ORG_ID },
        CTX
      )) as any;
      expect(result.totalDonations).toBe(3500);
      expect(result.donationCount).toBe(3);
      expect(result.donorCount).toBe(2);
      expect(result.averageDonation).toBe(1167);
    });

    it('filters by campaign when entityType is campaign', async () => {
      mockDonationRepo.findPaginated.mockResolvedValue({
        data: [{ amount: 500, contact_id: 'c1', date: '2026-01-01' }],
      });
      await executeToolCall(
        'get_donation_stats',
        { entityType: 'campaign', entityId: 'camp-1' },
        CTX
      );
      expect(mockDonationRepo.findPaginated).toHaveBeenCalledWith(
        ORG_ID,
        expect.objectContaining({ campaignId: 'camp-1' })
      );
    });

    it('filters by contact when entityType is contact', async () => {
      mockDonationRepo.findPaginated.mockResolvedValue({
        data: [{ amount: 1000, contact_id: 'c1', date: '2026-01-01' }],
      });
      await executeToolCall(
        'get_donation_stats',
        { entityType: 'contact', entityId: 'c1' },
        CTX
      );
      expect(mockDonationRepo.findPaginated).toHaveBeenCalledWith(
        ORG_ID,
        expect.objectContaining({ contactId: 'c1' })
      );
    });

    it('caps recentDonations at 5', async () => {
      const donations = Array.from({ length: 10 }, (_, i) => ({
        amount: 100 * (i + 1),
        contact_id: `c${i}`,
        date: '2026-01-01',
      }));
      mockDonationRepo.findPaginated.mockResolvedValue({ data: donations });
      const result = (await executeToolCall(
        'get_donation_stats',
        { entityType: 'organization', entityId: ORG_ID },
        CTX
      )) as any;
      expect(result.recentDonations).toHaveLength(5);
      expect(result.donationCount).toBe(10);
    });
  });

  // ── search_campaigns ──────────────────────────────────────────────────────

  describe('search_campaigns', () => {
    it('filters campaigns by name query', async () => {
      mockCampaignRepo.findByOrganization.mockResolvedValue([
        { name: 'Fall Gala', status: 'active' },
        { name: 'Spring Appeal', status: 'active' },
      ]);
      const result = (await executeToolCall('search_campaigns', { query: 'fall' }, CTX)) as any[];
      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Fall Gala');
    });

    it('returns all campaigns when query is empty', async () => {
      mockCampaignRepo.findByOrganization.mockResolvedValue([
        { name: 'Campaign A' },
        { name: 'Campaign B' },
      ]);
      const result = (await executeToolCall('search_campaigns', {}, CTX)) as any[];
      expect(result).toHaveLength(2);
    });

    it('caps results at 10', async () => {
      const campaigns = Array.from({ length: 15 }, (_, i) => ({ name: `Campaign ${i}` }));
      mockCampaignRepo.findByOrganization.mockResolvedValue(campaigns);
      const result = (await executeToolCall('search_campaigns', {}, CTX)) as any[];
      expect(result).toHaveLength(10);
    });
  });

  // ── get_donor_insights (no API key) ───────────────────────────────────────

  describe('get_donor_insights', () => {
    it('returns fallback insights when no API key', async () => {
      mockContactRepo.findById.mockResolvedValue(mockContact);
      const result = (await executeToolCall(
        'get_donor_insights',
        { contactId: 'contact-1' },
        CTX
      )) as any;
      expect(result.contact).toEqual(mockContact);
      expect(result.insights.giving_pattern).toContain('active');
      expect(result.insights.recommendations).toContain(
        'Configure ANTHROPIC_API_KEY in .env to enable AI-powered insights'
      );
    });

    it('returns high engagement for donors over 100k', async () => {
      mockContactRepo.findById.mockResolvedValue({ ...mockContact, totalGiven: 200000 });
      const result = (await executeToolCall(
        'get_donor_insights',
        { contactId: 'contact-1' },
        CTX
      )) as any;
      expect(result.insights.engagement_level).toBe('high');
    });

    it('returns medium engagement for donors under 100k', async () => {
      mockContactRepo.findById.mockResolvedValue(mockContact);
      const result = (await executeToolCall(
        'get_donor_insights',
        { contactId: 'contact-1' },
        CTX
      )) as any;
      expect(result.insights.engagement_level).toBe('medium');
    });
  });

  // ── segment_contacts ──────────────────────────────────────────────────────

  describe('segment_contacts', () => {
    const contacts = [
      { ...mockContact, totalGiven: 500 },
      { ...mockContact, id: 'c2', totalGiven: 2000, tags: ['annual'], donorStatus: 'recurring' },
      { ...mockContact, id: 'c3', totalGiven: 10000, tags: ['gala'], lastGiftDate: '2020-01-01' },
    ];

    it('filters by minDonationAmount', async () => {
      mockContactRepo.findByOrganization.mockResolvedValue(contacts);
      const result = (await executeToolCall(
        'segment_contacts',
        {
          criteria: { minDonationAmount: 1000 },
        },
        CTX
      )) as any;
      expect(result.count).toBe(2);
    });

    it('filters by maxDonationAmount', async () => {
      mockContactRepo.findByOrganization.mockResolvedValue(contacts);
      const result = (await executeToolCall(
        'segment_contacts',
        {
          criteria: { maxDonationAmount: 1000 },
        },
        CTX
      )) as any;
      expect(result.count).toBe(1);
    });

    it('filters by tags', async () => {
      mockContactRepo.findByOrganization.mockResolvedValue(contacts);
      const result = (await executeToolCall(
        'segment_contacts',
        {
          criteria: { tags: ['annual'] },
        },
        CTX
      )) as any;
      expect(result.count).toBe(1);
    });

    it('filters by donation frequency', async () => {
      mockContactRepo.findByOrganization.mockResolvedValue(contacts);
      const result = (await executeToolCall(
        'segment_contacts',
        {
          criteria: { donationFrequency: 'recurring' },
        },
        CTX
      )) as any;
      expect(result.count).toBe(1);
    });

    it('caps results at 20', async () => {
      const many = Array.from({ length: 30 }, (_, i) => ({
        ...mockContact,
        id: `c${i}`,
        totalGiven: 1000,
      }));
      mockContactRepo.findByOrganization.mockResolvedValue(many);
      const result = (await executeToolCall('segment_contacts', { criteria: {} }, CTX)) as any;
      expect(result.contacts).toHaveLength(20);
      expect(result.count).toBe(30);
    });
  });

  // ── draft_personalized_email (no API key) ─────────────────────────────────

  describe('draft_personalized_email', () => {
    it('returns fallback email for thank_you purpose', async () => {
      mockContactRepo.findById.mockResolvedValue(mockContact);
      const result = (await executeToolCall(
        'draft_personalized_email',
        {
          contactId: 'contact-1',
          purpose: 'thank_you',
        },
        CTX
      )) as any;
      expect(result.to).toBe('alice@example.com');
      expect(result.subject).toBe('thank you');
      expect(result.body).toContain('Dear Alice');
      expect(result.body).toContain('generous support');
    });

    it('returns fallback email for re_engagement purpose', async () => {
      mockContactRepo.findById.mockResolvedValue(mockContact);
      const result = (await executeToolCall(
        'draft_personalized_email',
        {
          contactId: 'contact-1',
          purpose: 're_engagement',
        },
        CTX
      )) as any;
      expect(result.body).toContain('reconnect');
    });

    it('throws when contact not found', async () => {
      mockContactRepo.findById.mockResolvedValue(null);
      await expect(
        executeToolCall(
          'draft_personalized_email',
          {
            contactId: 'bad',
            purpose: 'thank_you',
          },
          CTX
        )
      ).rejects.toThrow('Contact not found');
    });
  });

  // ── Unknown tool ──────────────────────────────────────────────────────────

  it('throws for unknown tool name', async () => {
    await expect(executeToolCall('nonexistent_tool', {}, CTX)).rejects.toThrow('Unknown tool');
  });
});
