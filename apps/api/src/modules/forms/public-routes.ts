import { FastifyInstance } from 'fastify';
import { sendSuccess, sendCreated } from '../../infrastructure/http/response.js';
import { formService } from './service.js';
import { submitFormSchema } from './validation.js';

export async function publicFormRoutes(app: FastifyInstance) {
  app.get('/public/forms/:slug', async (request, reply) => {
    const { slug } = request.params as { slug: string };
    const form = await formService.getPublicForm(slug);
    return sendSuccess(reply, form);
  });

  app.post('/public/forms/:slug/view', async (request, reply) => {
    const { slug } = request.params as { slug: string };
    await formService.trackView(slug);
    return sendSuccess(reply, { tracked: true });
  });

  app.post('/public/forms/:slug/submit', async (request, reply) => {
    const { slug } = request.params as { slug: string };
    const data = submitFormSchema.parse(request.body);
    const meta = {
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'],
      referrer: request.headers.referer || request.headers.referrer,
      utmSource: (request.query as any)?.utm_source,
      utmMedium: (request.query as any)?.utm_medium,
      utmCampaign: (request.query as any)?.utm_campaign,
    };
    const result = await formService.submitForm(slug, data, meta as any);
    return sendCreated(reply, result);
  });
}
