import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../../infrastructure/auth/index.js', () => ({
  requireAuth: async () => {},
  requirePermission: () => async () => {},
}));

vi.mock('../../../infrastructure/tenant/context.js', () => ({
  requireTenantContext: () => async (req: any) => {
    req.tenant = { organizationId: 'org-test-123' };
  },
}));

vi.mock('../../../infrastructure/auth/permissions.js', () => ({
  Permission: { ANALYTICS_READ: 'analytics:read' },
}));

vi.mock('../../../infrastructure/http/response.js', () => ({
  sendSuccess: (reply: any, data: any) => reply.send({ data }),
}));

// Track calls to getOrSet to verify caching behavior
const mockGetOrSet = vi.fn((_key: string, factory: Function) => factory());

vi.mock('../../../infrastructure/cache/redis.js', () => ({
  cache: {
    getOrSet: (...args: any[]) => mockGetOrSet(...(args as [any, any])),
  },
}));

// Build a chainable mock that captures query context and returns controlled data
function createDbMock(results: Record<string, any>) {
  let callIndex = 0;
  const resultKeys = Object.keys(results);

  const chain: any = {};
  const chainMethods = [
    'selectFrom',
    'leftJoin',
    'where',
    'select',
    'groupBy',
    'orderBy',
    'limit',
    'offset',
  ];
  chainMethods.forEach((m) => {
    chain[m] = vi.fn().mockReturnValue(chain);
  });

  chain.executeTakeFirstOrThrow = vi.fn().mockImplementation(() => {
    const key = resultKeys[callIndex++];
    return Promise.resolve(results[key] ?? {});
  });
  chain.execute = vi.fn().mockImplementation(() => {
    const key = resultKeys[callIndex++];
    return Promise.resolve(results[key] ?? []);
  });

  return chain;
}

const defaultResults: Record<string, any> = {
  donorCounts: { active: '25', newThisMonth: '5', newLastMonth: '3' },
  donationRevenue: { thisMonth: '5000', lastMonth: '4000', total: '50000' },
  monthlyRevenue: [
    { month: 'Jan', monthKey: '2026-01', amount: '3000' },
    { month: 'Feb', monthKey: '2026-02', amount: '5000' },
  ],
  campaignBreakdown: [
    { name: 'Annual Gala', raisedAmount: '20000' },
    { name: 'Spring Drive', raisedAmount: '10000' },
  ],
  donorSegments: [
    { donor_status: 'active', donors: '20', amount: '40000' },
    { donor_status: 'lapsed', donors: '5', amount: '10000' },
  ],
  activeCampaigns: { count: '3' },
  upcomingEvents: { count: '2' },
};

let dbMock: any;

vi.mock('../../../infrastructure/database/kysely.js', () => ({
  get db() {
    return dbMock;
  },
}));

// Need to mock kysely's sql tag
vi.mock('kysely', async (importOriginal) => {
  const actual = (await importOriginal()) as any;
  return {
    ...actual,
    sql: new Proxy(actual.sql ?? (() => {}), {
      apply: () => ({ as: () => 'mocked' }),
      get: (_target: any, prop: string) => {
        if (prop === 'raw') return () => ({ as: () => 'mocked' });
        return (..._args: any[]) => ({ as: () => 'mocked' });
      },
    }),
  };
});

import Fastify from 'fastify';

const ORG_ID = 'org-test-123';

describe('dashboard stats route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dbMock = createDbMock(defaultResults);
  });

  async function buildApp() {
    const app = Fastify();
    const { dashboardRoutes } = await import('../routes.js');
    await app.register(dashboardRoutes);
    await app.ready();
    return app;
  }

  it('returns 200 with dashboard stats', async () => {
    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/dashboard/stats' });
    const body = res.json();

    expect(res.statusCode).toBe(200);
    expect(body.data).toBeDefined();
    expect(body.data.donors).toBeDefined();
    expect(body.data.revenue).toBeDefined();
    expect(body.data.campaigns).toBeDefined();
    expect(body.data.events).toBeDefined();
    expect(body.data.charts).toBeDefined();
  });

  it('returns correct donor counts', async () => {
    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/dashboard/stats' });
    const { donors } = res.json().data;

    expect(donors.active).toBe(25);
    expect(donors.newThisMonth).toBe(5);
  });

  it('computes positive revenue trend when thisMonth > lastMonth', async () => {
    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/dashboard/stats' });
    const { revenue } = res.json().data;

    // (5000 - 4000) / 4000 * 100 = 25
    expect(revenue.trendPct).toBe(25);
    expect(revenue.thisMonth).toBe(5000);
    expect(revenue.lastMonth).toBe(4000);
  });

  it('computes negative revenue trend when thisMonth < lastMonth', async () => {
    dbMock = createDbMock({
      ...defaultResults,
      donationRevenue: { thisMonth: '2000', lastMonth: '4000', total: '50000' },
    });

    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/dashboard/stats' });
    const { revenue } = res.json().data;

    // (2000 - 4000) / 4000 * 100 = -50
    expect(revenue.trendPct).toBe(-50);
  });

  it('returns 0 revenue trend when lastMonth is 0', async () => {
    dbMock = createDbMock({
      ...defaultResults,
      donationRevenue: { thisMonth: '1000', lastMonth: '0', total: '1000' },
    });

    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/dashboard/stats' });
    const { revenue } = res.json().data;

    expect(revenue.trendPct).toBe(0);
  });

  it('computes positive donor trend correctly', async () => {
    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/dashboard/stats' });
    const { donors } = res.json().data;

    // (5 - 3) / 3 * 100 ~ 66.67
    expect(donors.trendPct).toBeCloseTo(66.67, 1);
  });

  it('returns 0 donor trend when lastMonth new donors is 0', async () => {
    dbMock = createDbMock({
      ...defaultResults,
      donorCounts: { active: '10', newThisMonth: '3', newLastMonth: '0' },
    });

    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/dashboard/stats' });
    const { donors } = res.json().data;

    expect(donors.trendPct).toBe(0);
  });

  it('includes monthlyRevenue chart data', async () => {
    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/dashboard/stats' });
    const { charts } = res.json().data;

    expect(charts.monthlyRevenue).toHaveLength(2);
    expect(charts.monthlyRevenue[0]).toEqual({ date: 'Jan', amount: 3000 });
    expect(charts.monthlyRevenue[1]).toEqual({ date: 'Feb', amount: 5000 });
  });

  it('includes campaignBreakdown chart data', async () => {
    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/dashboard/stats' });
    const { charts } = res.json().data;

    expect(charts.campaignBreakdown).toHaveLength(2);
    expect(charts.campaignBreakdown[0]).toEqual({ name: 'Annual Gala', value: 20000 });
  });

  it('includes donorSegments chart data', async () => {
    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/dashboard/stats' });
    const { charts } = res.json().data;

    expect(charts.donorSegments).toHaveLength(2);
    expect(charts.donorSegments[0]).toEqual({ segment: 'active', donors: 20, amount: 40000 });
  });

  it('returns correct active campaigns count', async () => {
    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/dashboard/stats' });
    const { campaigns } = res.json().data;

    expect(campaigns.active).toBe(3);
  });

  it('returns correct upcoming events count', async () => {
    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/dashboard/stats' });
    const { events } = res.json().data;

    expect(events.upcoming).toBe(2);
  });

  it('cache key includes organizationId', async () => {
    const app = await buildApp();
    await app.inject({ method: 'GET', url: '/api/dashboard/stats' });

    expect(mockGetOrSet).toHaveBeenCalledWith(
      `dashboard:stats:${ORG_ID}`,
      expect.any(Function),
      30
    );
  });

  it('returns total revenue', async () => {
    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/dashboard/stats' });
    const { revenue } = res.json().data;

    expect(revenue.total).toBe(50000);
  });

  it('handles empty monthly revenue array', async () => {
    dbMock = createDbMock({
      ...defaultResults,
      monthlyRevenue: [],
    });

    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/dashboard/stats' });
    const { charts } = res.json().data;

    expect(charts.monthlyRevenue).toEqual([]);
  });

  it('handles empty donor segments array', async () => {
    dbMock = createDbMock({
      ...defaultResults,
      donorSegments: [],
    });

    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/dashboard/stats' });
    const { charts } = res.json().data;

    expect(charts.donorSegments).toEqual([]);
  });

  it('maps null donor segment to "unknown"', async () => {
    dbMock = createDbMock({
      ...defaultResults,
      donorSegments: [{ donor_status: null, donors: '2', amount: '100' }],
    });

    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/dashboard/stats' });
    const { charts } = res.json().data;

    expect(charts.donorSegments[0].segment).toBe('unknown');
  });

  it('handles zero values for all stats gracefully', async () => {
    dbMock = createDbMock({
      donorCounts: { active: '0', newThisMonth: '0', newLastMonth: '0' },
      donationRevenue: { thisMonth: '0', lastMonth: '0', total: '0' },
      monthlyRevenue: [],
      campaignBreakdown: [],
      donorSegments: [],
      activeCampaigns: { count: '0' },
      upcomingEvents: { count: '0' },
    });

    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/dashboard/stats' });
    const body = res.json().data;

    expect(body.donors.active).toBe(0);
    expect(body.revenue.total).toBe(0);
    expect(body.revenue.trendPct).toBe(0);
    expect(body.donors.trendPct).toBe(0);
    expect(body.campaigns.active).toBe(0);
    expect(body.events.upcoming).toBe(0);
  });
});
