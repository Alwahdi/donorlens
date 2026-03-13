import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockDb = {
  selectFrom: vi.fn(),
};

vi.mock('../../../infrastructure/database/index.js', () => ({
  db: new Proxy(
    {},
    {
      get: (_, prop) => (mockDb as any)[prop],
    }
  ),
}));

import { slaService, type SlaStatus } from '../sla-service.js';

beforeEach(() => vi.clearAllMocks());

function mockSelectChain(result: unknown) {
  const chain = {
    selectAll: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    executeTakeFirst: vi.fn().mockResolvedValue(result),
    execute: vi.fn().mockResolvedValue(Array.isArray(result) ? result : []),
  };
  mockDb.selectFrom.mockReturnValue(chain);
  return chain;
}

describe('slaService', () => {
  describe('getSlaPolicy', () => {
    it('returns DB policy when found', async () => {
      mockSelectChain({ firstResponseMinutes: 30, resolutionMinutes: 120 });
      const policy = await slaService.getSlaPolicy('urgent');
      expect(policy).toEqual({ firstResponse: 30, resolution: 120 });
    });

    it('returns default for known priority when DB has no policy', async () => {
      mockSelectChain(undefined);
      const policy = await slaService.getSlaPolicy('high');
      expect(policy).toEqual({ firstResponse: 240, resolution: 1440 });
    });

    it('returns medium defaults for unknown priority', async () => {
      mockSelectChain(undefined);
      const policy = await slaService.getSlaPolicy('unknown-priority');
      expect(policy).toEqual({ firstResponse: 480, resolution: 2880 });
    });
  });

  describe('calculateSlaStatus', () => {
    beforeEach(() => {
      // Mock getSlaPolicy to return defaults (no DB policy)
      mockSelectChain(undefined);
    });

    it('returns on_track when elapsed is under 80% of target', async () => {
      const now = new Date();
      const ticket = {
        createdAt: new Date(now.getTime() - 10 * 60000), // 10 minutes ago
        firstResponseAt: null,
        resolvedAt: null,
        priority: 'medium', // 480min FR, 2880min resolution
      };

      const sla = await slaService.calculateSlaStatus(ticket);
      expect(sla.firstResponse.status).toBe('on_track');
      expect(sla.resolution.status).toBe('on_track');
      expect(sla.firstResponse.respondedAt).toBeNull();
      expect(sla.resolution.resolvedAt).toBeNull();
    });

    it('returns at_risk when elapsed is >= 80% but < 100% of target', async () => {
      const now = new Date();
      // For medium priority: FR target = 480 min, 80% = 384 min
      const ticket = {
        createdAt: new Date(now.getTime() - 400 * 60000), // 400 min ago
        firstResponseAt: null,
        resolvedAt: null,
        priority: 'medium',
      };

      const sla = await slaService.calculateSlaStatus(ticket);
      expect(sla.firstResponse.status).toBe('at_risk');
      expect(sla.firstResponse.elapsed).toBeGreaterThanOrEqual(384);
      expect(sla.firstResponse.target).toBe(480);
    });

    it('returns breached when elapsed >= 100% of target', async () => {
      const now = new Date();
      // For medium priority: FR target = 480 min
      const ticket = {
        createdAt: new Date(now.getTime() - 500 * 60000), // 500 min ago
        firstResponseAt: null,
        resolvedAt: null,
        priority: 'medium',
      };

      const sla = await slaService.calculateSlaStatus(ticket);
      expect(sla.firstResponse.status).toBe('breached');
    });

    it('calculates elapsed correctly when first_response_at is set', async () => {
      const createdAt = new Date('2026-01-01T00:00:00Z');
      const firstResponseAt = new Date('2026-01-01T01:00:00Z'); // 60 min later

      const ticket = {
        createdAt,
        firstResponseAt,
        resolvedAt: null,
        priority: 'medium',
      };

      const sla = await slaService.calculateSlaStatus(ticket);
      expect(sla.firstResponse.elapsed).toBe(60);
      expect(sla.firstResponse.respondedAt).toBe(firstResponseAt.toISOString());
      expect(sla.firstResponse.status).toBe('on_track');
    });

    it('handles snake_case field names (created_at, first_response_at, resolved_at)', async () => {
      const createdAt = new Date('2026-01-01T00:00:00Z');
      const resolvedAt = new Date('2026-01-01T02:00:00Z'); // 120 min later

      const ticket = {
        created_at: createdAt,
        first_response_at: null,
        resolved_at: resolvedAt,
        priority: 'low',
      };

      const sla = await slaService.calculateSlaStatus(ticket);
      expect(sla.resolution.resolvedAt).toBe(resolvedAt.toISOString());
      expect(sla.resolution.elapsed).toBe(120);
    });

    it('returns correct target values from policy', async () => {
      // Override to return urgent defaults
      mockSelectChain(undefined);

      const ticket = {
        createdAt: new Date(),
        firstResponseAt: null,
        resolvedAt: null,
        priority: 'urgent', // 60min FR, 240min resolution
      };

      const sla = await slaService.calculateSlaStatus(ticket);
      expect(sla.firstResponse.target).toBe(60);
      expect(sla.resolution.target).toBe(240);
    });
  });

  describe('getSlaMetrics', () => {
    it('returns zero metrics when no tickets exist', async () => {
      const chain = mockSelectChain([]);
      chain.execute.mockResolvedValue([]);

      const metrics = await slaService.getSlaMetrics();
      expect(metrics.totalTickets).toBe(0);
      expect(metrics.totalBreached).toBe(0);
      expect(metrics.avgFirstResponseMinutes).toBe(0);
      expect(metrics.avgResolutionMinutes).toBe(0);
    });

    it('aggregates metrics by priority', async () => {
      const now = new Date();
      const tickets = [
        {
          id: 't1',
          priority: 'high',
          status: 'resolved',
          createdAt: new Date(now.getTime() - 120 * 60000),
          firstResponseAt: new Date(now.getTime() - 60 * 60000),
          resolvedAt: new Date(now.getTime() - 10 * 60000),
        },
        {
          id: 't2',
          priority: 'high',
          status: 'resolved',
          createdAt: new Date(now.getTime() - 200 * 60000),
          firstResponseAt: new Date(now.getTime() - 100 * 60000),
          resolvedAt: now,
        },
      ];

      // First call returns tickets, subsequent calls for getSlaPolicy return undefined
      const chain = {
        selectAll: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        executeTakeFirst: vi.fn().mockResolvedValue(undefined),
        execute: vi.fn().mockResolvedValue(tickets),
      };
      mockDb.selectFrom.mockReturnValue(chain);

      const metrics = await slaService.getSlaMetrics();
      expect(metrics.totalTickets).toBe(2);
      expect(metrics.complianceByPriority).toHaveProperty('high');
      expect(metrics.complianceByPriority.high.total).toBe(2);
    });
  });

  describe('checkSlaBreach', () => {
    it('returns empty array when no open tickets', async () => {
      const chain = mockSelectChain([]);

      const breached = await slaService.checkSlaBreach();
      expect(breached).toEqual([]);
    });

    it('detects first_response breach for tickets without response', async () => {
      const now = new Date();
      const openTickets = [
        {
          id: 'ticket-1',
          priority: 'urgent', // 60 min FR target
          status: 'open',
          createdAt: new Date(now.getTime() - 120 * 60000), // 120 min ago, no response
          firstResponseAt: null,
        },
      ];

      const chain = {
        selectAll: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        executeTakeFirst: vi.fn().mockResolvedValue(undefined),
        execute: vi.fn().mockResolvedValue(openTickets),
      };
      mockDb.selectFrom.mockReturnValue(chain);

      const breached = await slaService.checkSlaBreach();
      const frBreach = breached.find((b) => b.type === 'first_response');
      expect(frBreach).toBeDefined();
      expect(frBreach!.ticketId).toBe('ticket-1');
      expect(frBreach!.target).toBe(60);
      expect(frBreach!.elapsed).toBeGreaterThanOrEqual(120);
    });

    it('detects resolution breach for long-running tickets', async () => {
      const now = new Date();
      const openTickets = [
        {
          id: 'ticket-2',
          priority: 'urgent', // 240 min resolution target
          status: 'in_progress',
          createdAt: new Date(now.getTime() - 300 * 60000), // 300 min ago
          firstResponseAt: new Date(now.getTime() - 250 * 60000), // responded
        },
      ];

      const chain = {
        selectAll: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        executeTakeFirst: vi.fn().mockResolvedValue(undefined),
        execute: vi.fn().mockResolvedValue(openTickets),
      };
      mockDb.selectFrom.mockReturnValue(chain);

      const breached = await slaService.checkSlaBreach();
      const resBreach = breached.find((b) => b.type === 'resolution');
      expect(resBreach).toBeDefined();
      expect(resBreach!.ticketId).toBe('ticket-2');
      expect(resBreach!.target).toBe(240);
    });
  });
});
