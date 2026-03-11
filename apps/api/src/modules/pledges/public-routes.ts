import { FastifyInstance } from 'fastify';
import { sendSuccess } from '../../infrastructure/http/response.js';
import { pledgeService } from './service.js';
import {
  portalRecordPaymentSchema,
  portalCreatePaymentIntentSchema,
  portalConfirmPaymentSchema,
} from './validation.js';

export async function publicPledgePortalRoutes(app: FastifyInstance) {
  app.get('/public/pledge-portal/:token', async (request, reply) => {
    const { token } = request.params as { token: string };
    const pledge = await pledgeService.getByPortalToken(token);
    return sendSuccess(reply, pledge);
  });

  app.post('/public/pledge-portal/:token/create-payment-intent', async (request, reply) => {
    const { token } = request.params as { token: string };
    const { installmentId } = portalCreatePaymentIntentSchema.parse(request.body);
    const result = await pledgeService.createPortalPaymentIntent(token, installmentId);
    return sendSuccess(reply, result);
  });

  app.post('/public/pledge-portal/:token/confirm-payment', async (request, reply) => {
    const { token } = request.params as { token: string };
    const { installmentId, stripePaymentIntentId } = portalConfirmPaymentSchema.parse(request.body);
    const result = await pledgeService.confirmPortalPayment(
      token,
      installmentId,
      stripePaymentIntentId
    );
    return sendSuccess(reply, result);
  });

  // Keep legacy record-payment for manual/offline payments
  app.post('/public/pledge-portal/:token/record-payment', async (request, reply) => {
    const { token } = request.params as { token: string };
    const { installmentId, amount } = portalRecordPaymentSchema.parse(request.body);
    const result = await pledgeService.recordPaymentFromPortal(token, installmentId, amount);
    return sendSuccess(reply, result);
  });
}
