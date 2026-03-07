import { FastifyInstance } from 'fastify';
import { sendSuccess } from '../../infrastructure/http/response.js';
import { matchingGiftService } from './service.js';
import { companySearchSchema } from './validation.js';

export async function publicMatchingGiftRoutes(app: FastifyInstance) {
  app.get('/public/matching-gifts/companies/search', async (request, reply) => {
    const { q, limit } = companySearchSchema.parse(request.query);
    const companies = await matchingGiftService.searchCompanies(q, limit);
    return sendSuccess(reply, companies);
  });

  app.get('/public/matching-gifts/companies/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const company = await matchingGiftService.getCompany(id);
    return sendSuccess(reply, company);
  });
}
