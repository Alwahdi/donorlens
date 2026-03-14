import { FastifyInstance } from 'fastify';
import { sendSuccess, sendCreated } from '../../infrastructure/http/response.js';
import { formService } from './service.js';
import { submitFormSchema } from './validation.js';

const BASE = '/public/forms';

export async function publicFormRoutes(app: FastifyInstance) {
  app.get(`${BASE}/:orgSlug/:slug`, async (request, reply) => {
    const { orgSlug, slug } = request.params as { orgSlug: string; slug: string };
    const form = await formService.getPublicForm(orgSlug, slug);
    return sendSuccess(reply, form);
  });

  app.post(`${BASE}/:orgSlug/:slug/view`, async (request, reply) => {
    const { orgSlug, slug } = request.params as { orgSlug: string; slug: string };
    await formService.trackView(orgSlug, slug);
    return sendSuccess(reply, { tracked: true });
  });

  app.post(`${BASE}/:orgSlug/:slug/submit`, async (request, reply) => {
    const { orgSlug, slug } = request.params as { orgSlug: string; slug: string };
    const data = submitFormSchema.parse(request.body);
    const meta = {
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'],
      referrer: request.headers.referer || request.headers.referrer,
      utmSource: (request.query as any)?.utm_source,
      utmMedium: (request.query as any)?.utm_medium,
      utmCampaign: (request.query as any)?.utm_campaign,
    };
    const result = await formService.submitForm(orgSlug, slug, data, meta as any);
    return sendCreated(reply, result);
  });
}
