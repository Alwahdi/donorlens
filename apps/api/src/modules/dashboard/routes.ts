import { FastifyInstance } from 'fastify';
import { sql } from 'kysely';
import { requireAuth, requirePermission } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import { sendSuccess } from '../../infrastructure/http/response.js';
import { cache } from '../../infrastructure/cache/redis.js';
import { db } from '../../infrastructure/database/kysely.js';

export async function dashboardRoutes(app: FastifyInstance) {
  app.get(
    '/api/dashboard/stats',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ANALYTICS_READ),
      ],
    },
    async (request, reply) => {
      const { organizationId } = request.tenant!;
      const query = request.query as { from?: string; to?: string };
      const from = query.from ? new Date(query.from) : undefined;
      const to = query.to ? new Date(query.to) : undefined;

      const suffix = from || to ? `:${from?.toISOString() ?? ''}_${to?.toISOString() ?? ''}` : '';
      const cacheKey = `dashboard:stats:${organizationId}${suffix}`;

      const stats = await cache.getOrSet(
        cacheKey,
        () => computeStats(organizationId, from, to),
        300
      );
      return sendSuccess(reply, stats);
    }
  );
}

async function computeStats(organizationId: string, from?: Date, to?: Date) {
  const now = to ?? new Date();
  const effectiveNow = now instanceof Date ? now : new Date();
  const thisMonthStart = from ?? new Date(effectiveNow.getFullYear(), effectiveNow.getMonth(), 1);
  const lastMonthStart = new Date(thisMonthStart.getFullYear(), thisMonthStart.getMonth() - 1, 1);
  const sevenMonthsAgo = new Date(effectiveNow.getFullYear(), effectiveNow.getMonth() - 6, 1);

  const [
    donorCounts,
    donationRevenue,
    monthlyRevenue,
    campaignBreakdown,
    donorSegments,
    activeCampaigns,
    upcomingEvents,
  ] = await Promise.all([
    // ── Donor counts ─────────────────────────────────────────────────────────
    db
      .selectFrom('contacts as c')
      .where('c.organization_id', '=', organizationId)
      .where('c.deleted_at', 'is', null)
      .select([
        sql<number>`count(*) filter (where c.donor_status = 'active')`.as('active'),
        sql<number>`count(*) filter (where c.created_at >= ${thisMonthStart.toISOString()}::timestamptz)`.as(
          'newThisMonth'
        ),
        sql<number>`count(*) filter (where c.created_at >= ${lastMonthStart.toISOString()}::timestamptz and c.created_at < ${thisMonthStart.toISOString()}::timestamptz)`.as(
          'newLastMonth'
        ),
      ])
      .executeTakeFirstOrThrow(),

    // ── Donation revenue ──────────────────────────────────────────────────────
    db
      .selectFrom('donations as d')
      .where('d.organization_id', '=', organizationId)
      .where('d.deleted_at', 'is', null)
      .where('d.status', '=', 'completed')
      .select([
        sql<number>`coalesce(sum(d.amount) filter (where d.date >= ${thisMonthStart.toISOString()}::timestamptz), 0)`.as(
          'thisMonth'
        ),
        sql<number>`coalesce(sum(d.amount) filter (where d.date >= ${lastMonthStart.toISOString()}::timestamptz and d.date < ${thisMonthStart.toISOString()}::timestamptz), 0)`.as(
          'lastMonth'
        ),
        sql<number>`coalesce(sum(d.amount), 0)`.as('total'),
      ])
      .executeTakeFirstOrThrow(),

    // ── Monthly revenue (last 7 months) ───────────────────────────────────────
    db
      .selectFrom('donations as d')
      .where('d.organization_id', '=', organizationId)
      .where('d.deleted_at', 'is', null)
      .where('d.status', '=', 'completed')
      .where('d.date' as any, '>=', sevenMonthsAgo.toISOString() as any)
      .select([
        sql<string>`to_char(date_trunc('month', d.date), 'Mon')`.as('month'),
        sql<string>`to_char(date_trunc('month', d.date), 'YYYY-MM')`.as('monthKey'),
        sql<number>`coalesce(sum(d.amount), 0)`.as('amount'),
      ])
      .groupBy(sql`date_trunc('month', d.date)`)
      .orderBy(sql`date_trunc('month', d.date)`)
      .execute(),

    // ── Campaign breakdown ────────────────────────────────────────────────────
    db
      .selectFrom('campaigns as c')
      .where('c.organization_id', '=', organizationId)
      .where('c.deleted_at', 'is', null)
      .orderBy('c.raised_amount', 'desc')
      .limit(6)
      .select(['c.name', 'c.raised_amount'])
      .execute(),

    // ── Donor segments ────────────────────────────────────────────────────────
    db
      .selectFrom('contacts as c')
      .where('c.organization_id', '=', organizationId)
      .where('c.deleted_at', 'is', null)
      .select([
        'c.donor_status',
        sql<number>`count(*)`.as('donors'),
        sql<number>`coalesce(sum(c.total_given), 0)`.as('amount'),
      ])
      .groupBy('c.donor_status')
      .execute(),

    // ── Active campaigns count ────────────────────────────────────────────────
    db
      .selectFrom('campaigns as c')
      .where('c.organization_id', '=', organizationId)
      .where('c.deleted_at', 'is', null)
      .where('c.status', '=', 'active')
      .select(sql<number>`count(*)`.as('count'))
      .executeTakeFirstOrThrow(),

    // ── Upcoming events count ─────────────────────────────────────────────────
    db
      .selectFrom('events as e')
      .where('e.organization_id', '=', organizationId)
      .where('e.deleted_at', 'is', null)
      .where('e.status', '=', 'published')
      .where('e.start_date', '>', now.toISOString() as any)
      .select(sql<number>`count(*)`.as('count'))
      .executeTakeFirstOrThrow(),
  ]);

  // Compute revenue trend % (defensive: handle both camelCase and snake_case)
  const dr = donationRevenue as any;
  const dc = donorCounts as any;
  const revenueThisMonth = Number(dr.thisMonth ?? dr.this_month ?? 0);
  const revenueLastMonth = Number(dr.lastMonth ?? dr.last_month ?? 0);
  const revenueTrendPct =
    revenueLastMonth > 0 ? ((revenueThisMonth - revenueLastMonth) / revenueLastMonth) * 100 : 0;

  const newThisMonth = Number(dc.newThisMonth ?? dc.new_this_month ?? 0);
  const newLastMonth = Number(dc.newLastMonth ?? dc.new_last_month ?? 0);
  const donorTrendPct = newLastMonth > 0 ? ((newThisMonth - newLastMonth) / newLastMonth) * 100 : 0;

  return {
    donors: {
      active: Number(dc.active ?? 0),
      newThisMonth,
      trendPct: donorTrendPct,
    },
    revenue: {
      total: Number(dr.total ?? 0),
      thisMonth: revenueThisMonth,
      lastMonth: revenueLastMonth,
      trendPct: revenueTrendPct,
    },
    campaigns: {
      active: Number((activeCampaigns as any).count ?? 0),
    },
    events: {
      upcoming: Number((upcomingEvents as any).count ?? 0),
    },
    charts: {
      monthlyRevenue: monthlyRevenue.map((r) => ({
        date: r.month,
        amount: Number(r.amount),
      })),
      campaignBreakdown: campaignBreakdown.map((c: any) => ({
        name: c.name,
        value: Number(c.raisedAmount ?? c.raised_amount ?? 0),
      })),
      donorSegments: donorSegments.map((s: any) => ({
        segment: s.donorStatus ?? s.donor_status ?? 'unknown',
        donors: Number(s.donors),
        amount: Number(s.amount),
      })),
    },
  };
}
