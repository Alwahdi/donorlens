import { FastifyInstance } from 'fastify';
import { sendSuccess } from '../../infrastructure/http/response.js';
import { pledgeService } from './service.js';
import { portalRecordPaymentSchema } from './validation.js';

export async function publicPledgePortalRoutes(app: FastifyInstance) {
  app.get('/public/pledge-portal/:token', async (request, reply) => {
    const { token } = request.params as { token: string };
    const pledge = await pledgeService.getByPortalToken(token);
    return sendSuccess(reply, pledge);
  });

  app.post('/public/pledge-portal/:token/record-payment', async (request, reply) => {
    const { token } = request.params as { token: string };
    const { installmentId, amount } = portalRecordPaymentSchema.parse(request.body);
    const result = await pledgeService.recordPaymentFromPortal(token, installmentId, amount);
    return sendSuccess(reply, result);
  });
}
