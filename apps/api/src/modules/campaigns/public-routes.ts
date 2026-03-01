import { FastifyInstance } from 'fastify';
import { sendSuccess, sendCreated } from '../../infrastructure/http/response.js';
import { campaignService } from './service.js';
import { paymentService } from '../payments/service.js';
import { publicDonationIntentSchema } from '../payments/validation.js';

/**
 * Public Campaign Routes
 *
 * Unauthenticated endpoints for publicly shared campaigns.
 * Only active campaigns are accessible via these routes.
 */
export async function publicCampaignRoutes(app: FastifyInstance) {
  app.get('/public/campaigns/:slug', async (request, reply) => {
    const { slug } = request.params as { slug: string };
    const campaign = await campaignService.getPublicCampaign(slug);
    return sendSuccess(reply, campaign);
  });

  // Public donation payment intent — no auth required
  app.post('/public/campaigns/:slug/donate-intent', async (request, reply) => {
    const { slug } = request.params as { slug: string };
    const body = publicDonationIntentSchema.parse(request.body);
    const result = await paymentService.createPublicDonationIntent(slug, body);
    return sendCreated(reply, result);
  });
}
