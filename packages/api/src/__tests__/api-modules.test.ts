import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiClient } from '../client';
import { donorApi } from '../api/donor';
import { campaignApi } from '../api/campaign';
import { eventApi } from '../api/events';
import { dashboardApi } from '../api/dashboard';
import { paymentApi } from '../api/payments';

vi.mock('../client', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('../types/campaigns', () => ({
  mapCampaign: (r: unknown) => r,
}));

vi.mock('../types/events', () => ({
  mapEvent: (r: unknown) => r,
  mapEventTicket: (r: unknown) => r,
  mapEventAttendee: (r: unknown) => r,
}));

describe('API modules', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ── donorApi ──────────────────────────────────────────────────────────────

  describe('donorApi', () => {
    it('list calls GET /api/contacts', async () => {
      vi.mocked(apiClient.get).mockResolvedValue([]);
      await donorApi.list();
      expect(apiClient.get).toHaveBeenCalledWith('/api/contacts');
    });

    it('list passes query params from filters', async () => {
      vi.mocked(apiClient.get).mockResolvedValue([]);
      await donorApi.list({ page: 2, search: 'john' });
      expect(apiClient.get).toHaveBeenCalledWith('/api/contacts?page=2&search=john');
    });

    it('getById calls GET /api/contacts/:id', async () => {
      vi.mocked(apiClient.get).mockResolvedValue({ id: 'abc' });
      await donorApi.getById('abc');
      expect(apiClient.get).toHaveBeenCalledWith('/api/contacts/abc');
    });

    it('create calls POST /api/contacts with body', async () => {
      const body = { firstName: 'John', lastName: 'Doe', email: 'john@test.com' };
      vi.mocked(apiClient.post).mockResolvedValue({ id: '1', ...body });
      await donorApi.create(body as any);
      expect(apiClient.post).toHaveBeenCalledWith('/api/contacts', body, expect.any(Object));
    });

    it('update calls PUT /api/contacts/:id with body', async () => {
      const body = { firstName: 'Jane' };
      vi.mocked(apiClient.put).mockResolvedValue({ id: '1' });
      await donorApi.update('1', body as any);
      expect(apiClient.put).toHaveBeenCalledWith('/api/contacts/1', body);
    });

    it('delete calls DELETE /api/contacts/:id', async () => {
      vi.mocked(apiClient.delete).mockResolvedValue(undefined);
      await donorApi.delete('1');
      expect(apiClient.delete).toHaveBeenCalledWith('/api/contacts/1');
    });
  });

  // ── campaignApi ───────────────────────────────────────────────────────────

  describe('campaignApi', () => {
    it('list calls GET /api/campaigns', async () => {
      vi.mocked(apiClient.get).mockResolvedValue([]);
      await campaignApi.list();
      expect(apiClient.get).toHaveBeenCalledWith('/api/campaigns');
    });

    it('getById calls GET /api/campaigns/:id', async () => {
      vi.mocked(apiClient.get).mockResolvedValue({ id: 'c1' });
      await campaignApi.getById('c1');
      expect(apiClient.get).toHaveBeenCalledWith('/api/campaigns/c1');
    });

    it('create calls POST /api/campaigns', async () => {
      const body = { name: 'Spring Drive', goalCents: 100000 };
      vi.mocked(apiClient.post).mockResolvedValue({ id: '1', ...body });
      await campaignApi.create(body as any);
      expect(apiClient.post).toHaveBeenCalledWith('/api/campaigns', body, expect.any(Object));
    });

    it('delete calls DELETE /api/campaigns/:id', async () => {
      vi.mocked(apiClient.delete).mockResolvedValue(undefined);
      await campaignApi.delete('c1');
      expect(apiClient.delete).toHaveBeenCalledWith('/api/campaigns/c1');
    });
  });

  // ── eventApi ──────────────────────────────────────────────────────────────

  describe('eventApi', () => {
    it('list calls GET /api/events', async () => {
      vi.mocked(apiClient.get).mockResolvedValue([]);
      await eventApi.list();
      expect(apiClient.get).toHaveBeenCalledWith('/api/events');
    });

    it('getById calls GET /api/events/:id', async () => {
      vi.mocked(apiClient.get).mockResolvedValue({ id: 'e1' });
      await eventApi.getById('e1');
      expect(apiClient.get).toHaveBeenCalledWith('/api/events/e1');
    });

    it('create calls POST /api/events', async () => {
      const body = { name: 'Gala', startDate: '2026-06-01' };
      vi.mocked(apiClient.post).mockResolvedValue({ id: '1', ...body });
      await eventApi.create(body as any);
      expect(apiClient.post).toHaveBeenCalledWith('/api/events', body, expect.any(Object));
    });

    it('delete calls DELETE /api/events/:id', async () => {
      vi.mocked(apiClient.delete).mockResolvedValue(undefined);
      await eventApi.delete('e1');
      expect(apiClient.delete).toHaveBeenCalledWith('/api/events/e1');
    });

    it('getStats calls GET /api/events/:id/stats', async () => {
      vi.mocked(apiClient.get).mockResolvedValue({ totalAttendees: 50 });
      await eventApi.getStats('e1');
      expect(apiClient.get).toHaveBeenCalledWith('/api/events/e1/stats');
    });

    it('getTickets calls GET /api/events/:id/tickets', async () => {
      vi.mocked(apiClient.get).mockResolvedValue([]);
      await eventApi.getTickets('e1');
      expect(apiClient.get).toHaveBeenCalledWith('/api/events/e1/tickets');
    });

    it('createTicket calls POST /api/events/:id/tickets', async () => {
      const body = { name: 'VIP', priceCents: 5000 };
      vi.mocked(apiClient.post).mockResolvedValue({ id: 't1', ...body });
      await eventApi.createTicket('e1', body as any);
      expect(apiClient.post).toHaveBeenCalledWith('/api/events/e1/tickets', body);
    });

    it('getAttendees calls GET /api/events/:id/attendees', async () => {
      vi.mocked(apiClient.get).mockResolvedValue([]);
      await eventApi.getAttendees('e1');
      expect(apiClient.get).toHaveBeenCalledWith('/api/events/e1/attendees');
    });

    it('registerAttendee calls POST /api/events/:id/attendees', async () => {
      const body = {
        firstName: 'Alice',
        lastName: 'Smith',
        email: 'alice@test.com',
        ticketId: 't1',
      };
      vi.mocked(apiClient.post).mockResolvedValue({ id: 'a1', ...body });
      await eventApi.registerAttendee('e1', body as any);
      expect(apiClient.post).toHaveBeenCalledWith(
        '/api/events/e1/attendees',
        body,
        expect.any(Object)
      );
    });
  });

  // ── dashboardApi ──────────────────────────────────────────────────────────

  describe('dashboardApi', () => {
    it('getStats calls GET /api/dashboard/stats', async () => {
      vi.mocked(apiClient.get).mockResolvedValue({ totalDonors: 100 });
      await dashboardApi.getStats();
      expect(apiClient.get).toHaveBeenCalledWith('/api/dashboard/stats');
    });
  });

  // ── paymentApi ────────────────────────────────────────────────────────────

  describe('paymentApi', () => {
    it('getConnectStatus calls GET /api/payments/connect/status', async () => {
      vi.mocked(apiClient.get).mockResolvedValue(null);
      await paymentApi.getConnectStatus();
      expect(apiClient.get).toHaveBeenCalledWith('/api/payments/connect/status');
    });

    it('createDonationIntent calls POST /api/payments/donation-intent', async () => {
      const body = { campaignId: 'c1', amountCents: 5000 };
      vi.mocked(apiClient.post).mockResolvedValue({ clientSecret: 'pi_secret' });
      await paymentApi.createDonationIntent(body as any);
      expect(apiClient.post).toHaveBeenCalledWith('/api/payments/donation-intent', body);
    });

    it('listPayments calls GET /api/payments with pagination', async () => {
      vi.mocked(apiClient.get).mockResolvedValue([]);
      await paymentApi.listPayments({ page: 2, limit: 10 });
      expect(apiClient.get).toHaveBeenCalledWith('/api/payments?page=2&limit=10');
    });

    it('getSubscription calls GET /api/billing/subscription', async () => {
      vi.mocked(apiClient.get).mockResolvedValue({ plan: 'starter' });
      await paymentApi.getSubscription();
      expect(apiClient.get).toHaveBeenCalledWith('/api/billing/subscription');
    });
  });
});
