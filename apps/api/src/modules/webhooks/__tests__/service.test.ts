import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../repository.js', () => ({
  webhookRepository: {
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    getById: vi.fn(),
    listByOrg: vi.fn(),
    listDeliveries: vi.fn(),
    getEndpointsForEvent: vi.fn(),
    createDelivery: vi.fn(),
    updateDelivery: vi.fn(),
    getDelivery: vi.fn(),
    resetDeliveryForRetry: vi.fn(),
    getPendingRetries: vi.fn(),
  },
}));

vi.mock('../../../infrastructure/observability/index.js', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

import { webhookService } from '../service.js';
import { webhookRepository } from '../repository.js';

const mockRepo = webhookRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'org-1';
const ENDPOINT_ID = 'ep-1';
const DELIVERY_ID = 'del-1';

const mockEndpoint = {
  id: ENDPOINT_ID,
  organizationId: ORG_ID,
  url: 'https://example.com/webhook',
  secret: 'whsec_abc123',
  events: ['donation.created'],
  enabled: true,
  description: 'Test endpoint',
};

describe('webhookService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
  });

  describe('create', () => {
    it('generates secret and creates endpoint', async () => {
      mockRepo.create.mockResolvedValue({ id: 'ep-new' });
      await webhookService.create(
        ORG_ID,
        'https://example.com/hook',
        ['donation.created'],
        'My hook'
      );

      expect(mockRepo.create).toHaveBeenCalledWith(
        ORG_ID,
        'https://example.com/hook',
        expect.stringMatching(/^whsec_[a-f0-9]{48}$/),
        ['donation.created'],
        'My hook',
        true
      );
    });

    it('defaults enabled to true', async () => {
      mockRepo.create.mockResolvedValue({ id: 'ep-new' });
      await webhookService.create(ORG_ID, 'https://example.com/hook', ['donation.created']);
      expect(mockRepo.create).toHaveBeenCalledWith(
        ORG_ID,
        'https://example.com/hook',
        expect.any(String),
        ['donation.created'],
        null,
        true
      );
    });
  });

  describe('update', () => {
    it('delegates to repository', async () => {
      mockRepo.update.mockResolvedValue(mockEndpoint);
      await webhookService.update(ORG_ID, ENDPOINT_ID, { url: 'https://new.com/hook' });
      expect(mockRepo.update).toHaveBeenCalledWith(ORG_ID, ENDPOINT_ID, {
        url: 'https://new.com/hook',
      });
    });
  });

  describe('delete', () => {
    it('delegates to repository', async () => {
      mockRepo.delete.mockResolvedValue(undefined);
      await webhookService.delete(ORG_ID, ENDPOINT_ID);
      expect(mockRepo.delete).toHaveBeenCalledWith(ORG_ID, ENDPOINT_ID);
    });
  });

  describe('getById', () => {
    it('delegates to repository', async () => {
      mockRepo.getById.mockResolvedValue(mockEndpoint);
      const result = await webhookService.getById(ORG_ID, ENDPOINT_ID);
      expect(result).toEqual(mockEndpoint);
    });
  });

  describe('listByOrg', () => {
    it('delegates to repository', async () => {
      mockRepo.listByOrg.mockResolvedValue([mockEndpoint]);
      const result = await webhookService.listByOrg(ORG_ID);
      expect(result).toEqual([mockEndpoint]);
    });
  });

  describe('listDeliveries', () => {
    it('delegates to repository', async () => {
      mockRepo.listDeliveries.mockResolvedValue([]);
      await webhookService.listDeliveries(ENDPOINT_ID);
      expect(mockRepo.listDeliveries).toHaveBeenCalledWith(ENDPOINT_ID);
    });
  });

  describe('dispatch', () => {
    it('does nothing when no endpoints match', async () => {
      mockRepo.getEndpointsForEvent.mockResolvedValue([]);
      await webhookService.dispatch(ORG_ID, 'donation.created', { amount: 100 });
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('sends webhook with signature headers on success', async () => {
      mockRepo.getEndpointsForEvent.mockResolvedValue([mockEndpoint]);
      mockRepo.createDelivery.mockResolvedValue({ id: DELIVERY_ID });
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        text: vi.fn().mockResolvedValue('OK'),
      });
      mockRepo.updateDelivery.mockResolvedValue(undefined);

      await webhookService.dispatch(ORG_ID, 'donation.created', { amount: 100 });

      expect(mockFetch).toHaveBeenCalledWith(
        'https://example.com/webhook',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('"donation.created"'),
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            'X-Webhook-Event': 'donation.created',
            'X-Webhook-Delivery': DELIVERY_ID,
            'User-Agent': 'DonorLens-Webhooks/1.0',
          }),
        })
      );
      expect(mockRepo.updateDelivery).toHaveBeenCalledWith(DELIVERY_ID, 200, 'OK', 1, null);
    });

    it('sets retry on failed response', async () => {
      mockRepo.getEndpointsForEvent.mockResolvedValue([mockEndpoint]);
      mockRepo.createDelivery.mockResolvedValue({ id: DELIVERY_ID });
      mockFetch.mockResolvedValue({
        ok: false,
        status: 500,
        text: vi.fn().mockResolvedValue('Internal Server Error'),
      });
      mockRepo.updateDelivery.mockResolvedValue(undefined);

      await webhookService.dispatch(ORG_ID, 'donation.created', { amount: 100 });

      expect(mockRepo.updateDelivery).toHaveBeenCalledWith(
        DELIVERY_ID,
        500,
        'Internal Server Error',
        1,
        expect.any(String) // retry timestamp
      );
    });

    it('handles fetch errors gracefully', async () => {
      mockRepo.getEndpointsForEvent.mockResolvedValue([mockEndpoint]);
      mockRepo.createDelivery.mockResolvedValue({ id: DELIVERY_ID });
      mockFetch.mockRejectedValue(new Error('Network error'));
      mockRepo.updateDelivery.mockResolvedValue(undefined);

      await webhookService.dispatch(ORG_ID, 'donation.created', { amount: 100 });

      expect(mockRepo.updateDelivery).toHaveBeenCalledWith(
        DELIVERY_ID,
        null,
        'Network error',
        1,
        expect.any(String)
      );
    });

    it('dispatches to multiple endpoints', async () => {
      const ep2 = { ...mockEndpoint, id: 'ep-2', url: 'https://other.com/hook' };
      mockRepo.getEndpointsForEvent.mockResolvedValue([mockEndpoint, ep2]);
      mockRepo.createDelivery
        .mockResolvedValueOnce({ id: 'del-1' })
        .mockResolvedValueOnce({ id: 'del-2' });
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        text: vi.fn().mockResolvedValue('OK'),
      });
      mockRepo.updateDelivery.mockResolvedValue(undefined);

      await webhookService.dispatch(ORG_ID, 'donation.created', {});

      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(mockRepo.createDelivery).toHaveBeenCalledTimes(2);
    });
  });

  describe('replayDelivery', () => {
    it('returns null when endpoint not found', async () => {
      mockRepo.getById.mockResolvedValue(null);
      const result = await webhookService.replayDelivery(ORG_ID, ENDPOINT_ID, DELIVERY_ID);
      expect(result).toBeNull();
    });

    it('returns null when delivery not found', async () => {
      mockRepo.getById.mockResolvedValue(mockEndpoint);
      mockRepo.getDelivery.mockResolvedValue(null);
      const result = await webhookService.replayDelivery(ORG_ID, ENDPOINT_ID, DELIVERY_ID);
      expect(result).toBeNull();
    });

    it('returns null for non-failed delivery', async () => {
      mockRepo.getById.mockResolvedValue(mockEndpoint);
      mockRepo.getDelivery.mockResolvedValue({ status: 'delivered' });
      const result = await webhookService.replayDelivery(ORG_ID, ENDPOINT_ID, DELIVERY_ID);
      expect(result).toBeNull();
    });

    it('replays failed delivery', async () => {
      mockRepo.getById.mockResolvedValue(mockEndpoint);
      mockRepo.getDelivery.mockResolvedValue({ status: 'failed' });
      mockRepo.resetDeliveryForRetry.mockResolvedValue(undefined);

      const result = await webhookService.replayDelivery(ORG_ID, ENDPOINT_ID, DELIVERY_ID);
      expect(result).toEqual({ replayed: true });
      expect(mockRepo.resetDeliveryForRetry).toHaveBeenCalledWith(DELIVERY_ID);
    });

    it('replays dead delivery', async () => {
      mockRepo.getById.mockResolvedValue(mockEndpoint);
      mockRepo.getDelivery.mockResolvedValue({ status: 'dead' });
      mockRepo.resetDeliveryForRetry.mockResolvedValue(undefined);

      const result = await webhookService.replayDelivery(ORG_ID, ENDPOINT_ID, DELIVERY_ID);
      expect(result).toEqual({ replayed: true });
    });

    it('derives status when status field is missing', async () => {
      mockRepo.getById.mockResolvedValue(mockEndpoint);
      mockRepo.getDelivery.mockResolvedValue({
        attempts: 5,
        next_retry_at: null,
        delivered_at: null,
      });
      mockRepo.resetDeliveryForRetry.mockResolvedValue(undefined);

      const result = await webhookService.replayDelivery(ORG_ID, ENDPOINT_ID, DELIVERY_ID);
      // attempts >= 5, no next_retry_at, no delivered_at → dead
      expect(result).toEqual({ replayed: true });
    });
  });

  describe('sendTest', () => {
    it('returns null when endpoint not found', async () => {
      mockRepo.getById.mockResolvedValue(null);
      const result = await webhookService.sendTest(ORG_ID, ENDPOINT_ID);
      expect(result).toBeNull();
    });

    it('sends test webhook and returns success', async () => {
      mockRepo.getById.mockResolvedValue(mockEndpoint);
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        text: vi.fn().mockResolvedValue('Received'),
      });

      const result = await webhookService.sendTest(ORG_ID, ENDPOINT_ID);
      expect(result!.success).toBe(true);
      expect(result!.statusCode).toBe(200);
      expect(result!.responseBody).toBe('Received');
      expect(mockFetch).toHaveBeenCalledWith(
        mockEndpoint.url,
        expect.objectContaining({
          headers: expect.objectContaining({
            'X-Webhook-Event': 'test',
          }),
        })
      );
    });

    it('returns failure on HTTP error', async () => {
      mockRepo.getById.mockResolvedValue(mockEndpoint);
      mockFetch.mockResolvedValue({
        ok: false,
        status: 404,
        text: vi.fn().mockResolvedValue('Not Found'),
      });

      const result = await webhookService.sendTest(ORG_ID, ENDPOINT_ID);
      expect(result!.success).toBe(false);
      expect(result!.statusCode).toBe(404);
    });

    it('handles network errors', async () => {
      mockRepo.getById.mockResolvedValue(mockEndpoint);
      mockFetch.mockRejectedValue(new Error('Connection refused'));

      const result = await webhookService.sendTest(ORG_ID, ENDPOINT_ID);
      expect(result!.success).toBe(false);
      expect(result!.statusCode).toBeNull();
      expect(result!.responseBody).toBe('Connection refused');
    });
  });

  describe('retryPending', () => {
    it('does nothing when no pending retries', async () => {
      mockRepo.getPendingRetries.mockResolvedValue([]);
      await webhookService.retryPending();
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('retries pending deliveries', async () => {
      mockRepo.getPendingRetries.mockResolvedValue([
        {
          id: 'del-1',
          url: 'https://example.com/hook',
          secret: 'whsec_test',
          event_type: 'donation.created',
          payload: { amount: 100 },
          created_at: '2026-03-01T10:00:00Z',
          attempts: 1,
        },
      ]);
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        text: vi.fn().mockResolvedValue('OK'),
      });
      mockRepo.updateDelivery.mockResolvedValue(undefined);

      await webhookService.retryPending();

      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(mockRepo.updateDelivery).toHaveBeenCalledWith(
        'del-1',
        200,
        'OK',
        2,
        null // successful, no more retry
      );
    });

    it('schedules another retry when still failing and under 5 attempts', async () => {
      mockRepo.getPendingRetries.mockResolvedValue([
        {
          id: 'del-2',
          url: 'https://example.com/hook',
          secret: 'whsec_test',
          event_type: 'donation.created',
          payload: {},
          created_at: '2026-03-01T10:00:00Z',
          attempts: 2,
        },
      ]);
      mockFetch.mockResolvedValue({
        ok: false,
        status: 500,
        text: vi.fn().mockResolvedValue('Error'),
      });
      mockRepo.updateDelivery.mockResolvedValue(undefined);

      await webhookService.retryPending();

      expect(mockRepo.updateDelivery).toHaveBeenCalledWith(
        'del-2',
        500,
        'Error',
        3,
        expect.any(String) // retry at
      );
    });

    it('stops retrying after 5 attempts', async () => {
      mockRepo.getPendingRetries.mockResolvedValue([
        {
          id: 'del-3',
          url: 'https://example.com/hook',
          secret: 'whsec_test',
          event_type: 'donation.created',
          payload: {},
          created_at: '2026-03-01T10:00:00Z',
          attempts: 4,
        },
      ]);
      mockFetch.mockResolvedValue({
        ok: false,
        status: 500,
        text: vi.fn().mockResolvedValue('Error'),
      });
      mockRepo.updateDelivery.mockResolvedValue(undefined);

      await webhookService.retryPending();

      // attempts becomes 5, >= 5, no more retry
      expect(mockRepo.updateDelivery).toHaveBeenCalledWith(
        'del-3',
        500,
        'Error',
        5,
        null // no more retry
      );
    });

    it('handles fetch error during retry', async () => {
      mockRepo.getPendingRetries.mockResolvedValue([
        {
          id: 'del-4',
          url: 'https://example.com/hook',
          secret: 'whsec_test',
          event_type: 'donation.created',
          payload: {},
          created_at: '2026-03-01T10:00:00Z',
          attempts: 1,
        },
      ]);
      mockFetch.mockRejectedValue(new Error('Timeout'));
      mockRepo.updateDelivery.mockResolvedValue(undefined);

      await webhookService.retryPending();

      expect(mockRepo.updateDelivery).toHaveBeenCalledWith(
        'del-4',
        null,
        'Timeout',
        2,
        expect.any(String) // retry at
      );
    });
  });
});
