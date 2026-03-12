import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { sendSuccess } from '../../infrastructure/http/response.js';
import {
  addressSchema,
  validateAddress,
} from '../../infrastructure/validation/address-validation.js';
import { ZodError } from 'zod';
import { fromZodError } from '../../infrastructure/errors/index.js';

export async function addressRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    '/api/address/validate',
    { preHandler: [requireAuth] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      let parsed: ReturnType<typeof addressSchema.parse>;
      try {
        parsed = addressSchema.parse(request.body);
      } catch (err) {
        if (err instanceof ZodError) throw fromZodError(err);
        throw err;
      }

      const result = await validateAddress(parsed);
      return sendSuccess(reply, result);
    }
  );
}
