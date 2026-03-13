import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requirePlatformAdmin } from '../../infrastructure/auth/platform-admin.js';
import {
  sendSuccess,
  sendPaginated,
  sendCreated,
  sendNotFound,
} from '../../infrastructure/http/response.js';
import { kbService } from './service.js';
import {
  createCategorySchema,
  updateCategorySchema,
  createArticleSchema,
  updateArticleSchema,
  articleFiltersSchema,
} from './validation.js';

function clampPagination(page?: string, limit?: string) {
  const p = Math.max(1, parseInt(page ?? '1') || 1);
  const l = Math.min(100, Math.max(1, parseInt(limit ?? '20') || 20));
  return { page: p, limit: l, offset: (p - 1) * l };
}

export async function adminKbRoutes(app: FastifyInstance) {
  const adminPreHandler = [requireAuth, requirePlatformAdmin];

  // ─── Categories ─────────────────────────────────────────────────────────────

  app.get('/api/admin/kb/categories', { preHandler: adminPreHandler }, async (_request, reply) => {
    const categories = await kbService.listCategories();
    return sendSuccess(reply, categories);
  });

  app.post('/api/admin/kb/categories', { preHandler: adminPreHandler }, async (request, reply) => {
    const data = createCategorySchema.parse(request.body);
    const category = await kbService.createCategory(data);
    reply.header('Location', `/api/admin/kb/categories/${category.id}`);
    return sendCreated(reply, category);
  });

  app.put(
    '/api/admin/kb/categories/:id',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const data = updateCategorySchema.parse(request.body);

      try {
        const category = await kbService.updateCategory(id, data);
        return sendSuccess(reply, category);
      } catch (err: any) {
        if (err.code === 'KB_CATEGORY_NOT_FOUND') {
          return sendNotFound(reply, 'Category not found');
        }
        throw err;
      }
    }
  );

  app.delete(
    '/api/admin/kb/categories/:id',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params as { id: string };

      try {
        await kbService.deleteCategory(id);
        return reply.code(204).send();
      } catch (err: any) {
        if (err.code === 'KB_CATEGORY_NOT_FOUND') {
          return sendNotFound(reply, 'Category not found');
        }
        throw err;
      }
    }
  );

  // ─── Articles ───────────────────────────────────────────────────────────────

  app.get('/api/admin/kb/articles', { preHandler: adminPreHandler }, async (request, reply) => {
    const filters = articleFiltersSchema.parse(request.query);
    const result = await kbService.listAllArticles(filters);
    return sendPaginated(reply, result.data, result.pagination);
  });

  app.post('/api/admin/kb/articles', { preHandler: adminPreHandler }, async (request, reply) => {
    const data = createArticleSchema.parse(request.body);
    const user = request.user as any;
    const article = await kbService.createArticle(data, user.id);
    reply.header('Location', `/api/admin/kb/articles/${article.id}`);
    return sendCreated(reply, article);
  });

  app.get('/api/admin/kb/articles/:id', { preHandler: adminPreHandler }, async (request, reply) => {
    const { id } = request.params as { id: string };

    try {
      const article = await kbService.getArticleById(id);
      return sendSuccess(reply, article);
    } catch (err: any) {
      if (err.code === 'KB_ARTICLE_NOT_FOUND') {
        return sendNotFound(reply, 'Article not found');
      }
      throw err;
    }
  });

  app.put('/api/admin/kb/articles/:id', { preHandler: adminPreHandler }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const data = updateArticleSchema.parse(request.body);

    try {
      const article = await kbService.updateArticle(id, data);
      return sendSuccess(reply, article);
    } catch (err: any) {
      if (err.code === 'KB_ARTICLE_NOT_FOUND') {
        return sendNotFound(reply, 'Article not found');
      }
      throw err;
    }
  });

  app.delete(
    '/api/admin/kb/articles/:id',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params as { id: string };

      try {
        await kbService.deleteArticle(id);
        return reply.code(204).send();
      } catch (err: any) {
        if (err.code === 'KB_ARTICLE_NOT_FOUND') {
          return sendNotFound(reply, 'Article not found');
        }
        throw err;
      }
    }
  );

  app.post(
    '/api/admin/kb/articles/:id/publish',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params as { id: string };

      try {
        const article = await kbService.publishArticle(id);
        return sendSuccess(reply, article);
      } catch (err: any) {
        if (err.code === 'KB_ARTICLE_NOT_FOUND') {
          return sendNotFound(reply, 'Article not found');
        }
        throw err;
      }
    }
  );

  app.post(
    '/api/admin/kb/articles/:id/archive',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { id } = request.params as { id: string };

      try {
        const article = await kbService.archiveArticle(id);
        return sendSuccess(reply, article);
      } catch (err: any) {
        if (err.code === 'KB_ARTICLE_NOT_FOUND') {
          return sendNotFound(reply, 'Article not found');
        }
        throw err;
      }
    }
  );
}
