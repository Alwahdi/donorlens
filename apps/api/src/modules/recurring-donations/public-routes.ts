import { FastifyInstance } from 'fastify';
import { sendSuccess } from '../../infrastructure/http/response.js';
import { recurringDonationService } from './service.js';
import { portalUpdateAmountSchema, portalCancelSchema } from './validation.js';

export async function publicDonorPortalRoutes(app: FastifyInstance) {
  app.get('/public/donor-portal/:token', async (request, reply) => {
    const { token } = request.params as { token: string };
    const sub = await recurringDonationService.getByPortalToken(token);
    return sendSuccess(reply, sub);
  });

  app.post('/public/donor-portal/:token/update-amount', async (request, reply) => {
    const { token } = request.params as { token: string };
    const { amountCents } = portalUpdateAmountSchema.parse(request.body);
    const result = await recurringDonationService.updateAmountFromPortal(token, amountCents);
    return sendSuccess(reply, result);
  });

  app.post('/public/donor-portal/:token/pause', async (request, reply) => {
    const { token } = request.params as { token: string };
    const result = await recurringDonationService.pauseFromPortal(token);
    return sendSuccess(reply, result);
  });

  app.post('/public/donor-portal/:token/resume', async (request, reply) => {
    const { token } = request.params as { token: string };
    const result = await recurringDonationService.resumeFromPortal(token);
    return sendSuccess(reply, result);
  });

  app.post('/public/donor-portal/:token/cancel', async (request, reply) => {
    const { token } = request.params as { token: string };
    const body = request.body ? portalCancelSchema.parse(request.body) : {};
    const result = await recurringDonationService.cancelFromPortal(token, (body as any).reason);
    return sendSuccess(reply, result);
  });
}
