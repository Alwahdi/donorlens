import { FastifyInstance } from 'fastify';
import { sendSuccess, sendPaginated, sendNotFound } from '../../infrastructure/http/response.js';
import { kbService } from './service.js';
import { articleFiltersSchema, feedbackSchema } from './validation.js';

export async function kbRoutes(app: FastifyInstance) {
  // List published categories
  app.get('/api/kb/categories', async (_request, reply) => {
    const categories = await kbService.listCategories();
    return sendSuccess(reply, categories);
  });

  // List published articles (with filters + pagination)
  app.get('/api/kb/articles', async (request, reply) => {
    const filters = articleFiltersSchema.parse(request.query);
    const result = await kbService.listPublishedArticles(filters);
    return sendPaginated(reply, result.data, result.pagination);
  });

  // Get published article by slug (increments view count)
  app.get('/api/kb/articles/:slug', async (request, reply) => {
    const { slug } = request.params as { slug: string };

    try {
      const article = await kbService.getPublishedArticleBySlug(slug);
      return sendSuccess(reply, article);
    } catch (err: any) {
      if (err.code === 'KB_ARTICLE_NOT_FOUND') {
        return sendNotFound(reply, 'Article not found');
      }
      throw err;
    }
  });

  // Record feedback on an article
  app.post('/api/kb/articles/:id/feedback', async (request, reply) => {
    const { id } = request.params as { id: string };
    const { helpful } = feedbackSchema.parse(request.body);

    try {
      await kbService.recordFeedback(id, helpful);
      return sendSuccess(reply, { recorded: true });
    } catch (err: any) {
      if (err.code === 'KB_ARTICLE_NOT_FOUND') {
        return sendNotFound(reply, 'Article not found');
      }
      throw err;
    }
  });
}
