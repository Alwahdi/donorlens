import { FastifyInstance } from 'fastify';
import { sql } from 'kysely';
import { sendSuccess, sendCreated } from '../../infrastructure/http/response.js';
import { campaignService } from './service.js';
import { paymentService } from '../payments/service.js';
import { publicDonationIntentSchema } from '../payments/validation.js';
import { brandingService } from '../branding/service.js';
import { db } from '../../infrastructure/database/kysely.js';
import { cache } from '../../infrastructure/cache/redis.js';

function formatDonorName(name: string): string {
  if (!name || !name.trim()) return 'Anonymous';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

const BASE = '/public/campaigns';

export async function publicCampaignRoutes(app: FastifyInstance) {
  app.get(`${BASE}/:orgSlug/:slug`, async (request, reply) => {
    const { orgSlug, slug } = request.params as { orgSlug: string; slug: string };
    const campaign = await campaignService.getPublicCampaign(orgSlug, slug);
    const branding = await brandingService.getResolvedBranding(
      campaign.organizationId,
      'campaign',
      campaign.id
    );
    return sendSuccess(reply, { ...campaign, branding });
  });

  app.get(`${BASE}/:orgSlug/:slug/recent-donors`, async (request, reply) => {
    const { orgSlug, slug } = request.params as { orgSlug: string; slug: string };
    const campaign = await campaignService.getPublicCampaign(orgSlug, slug);

    const result = await cache.getOrSet(
      `campaigns:${campaign.id}:recent-donors`,
      async () => {
        const rows = await db
          .selectFrom('donations as d')
          .leftJoin('contacts as c', 'c.id', 'd.contact_id')
          .select([
            'd.donor_name',
            'd.amount',
            'd.created_at',
            'c.first_name',
            'c.last_name',
          ] as any)
          .where('d.campaign_id', '=', campaign.id)
          .where('d.status', '=', 'completed')
          .where('d.deleted_at', 'is', null)
          .orderBy('d.created_at', 'desc')
          .limit(15)
          .execute();

        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);

        const todayCountResult = await db
          .selectFrom('donations')
          .select(sql<number>`count(*)::int`.as('count'))
          .where('campaign_id', '=', campaign.id)
          .where('status', '=', 'completed')
          .where('deleted_at', 'is', null)
          .where('created_at', '>=', todayStart)
          .executeTakeFirst();

        const donors = rows.map((r: any) => {
          const fullName =
            r.donorName ??
            r.donor_name ??
            [r.firstName ?? r.first_name, r.lastName ?? r.last_name].filter(Boolean).join(' ');
          return {
            displayName: fullName ? formatDonorName(fullName) : 'Anonymous',
            amount: Number(r.amount),
            createdAt: r.createdAt ?? r.created_at,
          };
        });

        return {
          donors,
          todayCount: todayCountResult?.count ?? 0,
        };
      },
      30
    );

    return sendSuccess(reply, result);
  });

  app.post(`${BASE}/:orgSlug/:slug/donate-intent`, async (request, reply) => {
    const { orgSlug, slug } = request.params as { orgSlug: string; slug: string };
    const body = publicDonationIntentSchema.parse(request.body);
    const result = await paymentService.createPublicDonationIntent(orgSlug, slug, body);
    return sendCreated(reply, result);
  });
}
