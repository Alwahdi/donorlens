/**
 * Knowledge Base Routes Integration Tests (mocked DB)
 *
 * Public routes — no auth required, but auth middleware is registered
 * with /api/kb/* as a public path for consistency.
 */

import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';

// ── Mocks (before imports) ────────────────────────────────────────────────────

vi.mock('../../src/infrastructure/database/index.js', () => ({
  db: {
    selectFrom: vi.fn().mockReturnValue({
      selectAll: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      offset: vi.fn().mockReturnThis(),
      as: vi.fn().mockReturnThis(),
      executeTakeFirst: vi.fn().mockResolvedValue(undefined),
      execute: vi.fn().mockResolvedValue([]),
    }),
    fn: {
      countAll: vi.fn().mockReturnValue({ as: vi.fn() }),
    },
    updateTable: vi.fn().mockReturnValue({
      set: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      execute: vi.fn().mockResolvedValue([]),
    }),
  },
}));

vi.mock('../../src/infrastructure/database/kysely.js', () => ({
  db: {},
}));

vi.mock('../../src/modules/knowledge-base/service.js', () => ({
  kbService: {
    listCategories: vi.fn(),
    listPublishedArticles: vi.fn(),
    getPublishedArticleBySlug: vi.fn(),
    recordFeedback: vi.fn(),
  },
}));

vi.mock('../../src/infrastructure/observability/index.js', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));

// ── Imports (after mocks) ─────────────────────────────────────────────────────

import Fastify from 'fastify';
import { createAuthMiddleware } from '../../src/infrastructure/auth/middleware.js';
import { kbRoutes } from '../../src/modules/knowledge-base/routes.js';
import { kbService } from '../../src/modules/knowledge-base/service.js';
import { TEST_JWT_SECRET, TEST_JWT_ISSUER } from '../helpers/auth.helper.js';
import { DomainError } from '../../src/infrastructure/errors/index.js';

const mockService = kbService as unknown as Record<string, ReturnType<typeof vi.fn>>;

// ── App Setup ─────────────────────────────────────────────────────────────────

let app: FastifyInstance;

async function buildLocalTestApp() {
  const server = Fastify({ logger: false });

  server.addHook(
    'onRequest',
    createAuthMiddleware({
      secret: TEST_JWT_SECRET,
      issuer: TEST_JWT_ISSUER,
      publicPaths: ['/api/kb/*'],
    })
  );

  server.setErrorHandler((error, _request, reply) => {
    if (DomainError.isDomainError(error)) {
      const de = error as DomainError;
      return reply.status(de.statusCode).send(de.toResponse());
    }
    if (error.name === 'ZodError' || (error as any).issues) {
      return reply.status(422).send({
        error: {
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          issues: (error as any).issues,
        },
      });
    }
    const statusCode = (error as any).statusCode;
    if (statusCode && statusCode >= 400 && statusCode < 500) {
      return reply
        .status(statusCode)
        .send({ error: { message: error.message, code: 'HTTP_ERROR' } });
    }
    return reply.status(500).send({ error: { message: error.message, code: 'INTERNAL_ERROR' } });
  });

  await server.register(kbRoutes);
  await server.ready();
  return server;
}

beforeAll(async () => {
  app = await buildLocalTestApp();
});

afterAll(async () => {
  await app.close();
});

beforeEach(() => {
  vi.clearAllMocks();
});

// ═══════════════════════════════════════════════════════════════════════════════
// GET /api/kb/categories
// ═══════════════════════════════════════════════════════════════════════════════

describe('GET /api/kb/categories', () => {
  it('200 returns empty array when no categories', async () => {
    mockService.listCategories.mockResolvedValueOnce([]);

    const res = await app.inject({ method: 'GET', url: '/api/kb/categories' });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toEqual([]);
  });

  it('200 returns categories when data exists', async () => {
    const categories = [
      { id: 'cat-1', name: 'Getting Started', slug: 'getting-started', sortOrder: 0 },
      { id: 'cat-2', name: 'Billing', slug: 'billing', sortOrder: 1 },
    ];
    mockService.listCategories.mockResolvedValueOnce(categories);

    const res = await app.inject({ method: 'GET', url: '/api/kb/categories' });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
    expect(body.data[0].name).toBe('Getting Started');
    expect(body.data[1].name).toBe('Billing');
  });

  it('accessible without authentication (public route)', async () => {
    mockService.listCategories.mockResolvedValueOnce([]);

    const res = await app.inject({ method: 'GET', url: '/api/kb/categories' });

    expect(res.statusCode).toBe(200);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// GET /api/kb/articles
// ═══════════════════════════════════════════════════════════════════════════════

describe('GET /api/kb/articles', () => {
  it('200 returns paginated results', async () => {
    const articles = [
      { id: 'a1', title: 'How to donate', slug: 'how-to-donate', status: 'published' },
      { id: 'a2', title: 'Event setup', slug: 'event-setup', status: 'published' },
    ];
    mockService.listPublishedArticles.mockResolvedValueOnce({
      data: articles,
      pagination: { page: 1, limit: 20, total: 2, totalPages: 1 },
    });

    const res = await app.inject({ method: 'GET', url: '/api/kb/articles' });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
    expect(body.meta).toBeDefined();
    expect(body.meta.total).toBe(2);
    expect(body.meta.totalPages).toBe(1);
  });

  it('200 with search query filters correctly', async () => {
    const articles = [{ id: 'a1', title: 'Billing FAQ', slug: 'billing-faq', status: 'published' }];
    mockService.listPublishedArticles.mockResolvedValueOnce({
      data: articles,
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/kb/articles?search=billing',
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(1);
    expect(mockService.listPublishedArticles).toHaveBeenCalledWith(
      expect.objectContaining({ search: 'billing' })
    );
  });

  it('200 with category filter', async () => {
    mockService.listPublishedArticles.mockResolvedValueOnce({
      data: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/kb/articles?category=cat-1',
    });

    expect(res.statusCode).toBe(200);
    expect(mockService.listPublishedArticles).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'cat-1' })
    );
  });

  it('200 with pagination params', async () => {
    mockService.listPublishedArticles.mockResolvedValueOnce({
      data: [],
      pagination: { page: 2, limit: 10, total: 15, totalPages: 2 },
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/kb/articles?page=2&limit=10',
    });

    expect(res.statusCode).toBe(200);
    expect(mockService.listPublishedArticles).toHaveBeenCalledWith(
      expect.objectContaining({ page: 2, limit: 10 })
    );
  });

  it('accessible without authentication (public route)', async () => {
    mockService.listPublishedArticles.mockResolvedValueOnce({
      data: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
    });

    const res = await app.inject({ method: 'GET', url: '/api/kb/articles' });

    expect(res.statusCode).toBe(200);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// GET /api/kb/articles/:slug
// ═══════════════════════════════════════════════════════════════════════════════

describe('GET /api/kb/articles/:slug', () => {
  it('404 when article not found', async () => {
    const err = Object.assign(new Error('Article not found'), {
      code: 'KB_ARTICLE_NOT_FOUND',
      statusCode: 404,
      toResponse: () => ({ error: { message: 'Article not found', code: 'KB_ARTICLE_NOT_FOUND' } }),
    });
    Object.defineProperty(err, '_isDomainError', { value: true });
    mockService.getPublishedArticleBySlug.mockRejectedValueOnce(err);

    const res = await app.inject({ method: 'GET', url: '/api/kb/articles/nonexistent-article' });

    expect(res.statusCode).toBe(404);
  });

  it('200 returns article when found', async () => {
    const article = {
      id: 'a1',
      title: 'How to donate',
      slug: 'how-to-donate',
      content: '<p>Guide content here</p>',
      status: 'published',
      viewCount: 42,
    };
    mockService.getPublishedArticleBySlug.mockResolvedValueOnce(article);

    const res = await app.inject({ method: 'GET', url: '/api/kb/articles/how-to-donate' });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.title).toBe('How to donate');
    expect(body.data.slug).toBe('how-to-donate');
    expect(mockService.getPublishedArticleBySlug).toHaveBeenCalledWith('how-to-donate');
  });

  it('accessible without authentication (public route)', async () => {
    const article = { id: 'a1', title: 'Test', slug: 'test', status: 'published' };
    mockService.getPublishedArticleBySlug.mockResolvedValueOnce(article);

    const res = await app.inject({ method: 'GET', url: '/api/kb/articles/test' });

    expect(res.statusCode).toBe(200);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// POST /api/kb/articles/:id/feedback
// ═══════════════════════════════════════════════════════════════════════════════

describe('POST /api/kb/articles/:id/feedback', () => {
  it('200 records positive feedback', async () => {
    mockService.recordFeedback.mockResolvedValueOnce(undefined);

    const res = await app.inject({
      method: 'POST',
      url: '/api/kb/articles/a1/feedback',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ helpful: true }),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.recorded).toBe(true);
    expect(mockService.recordFeedback).toHaveBeenCalledWith('a1', true);
  });

  it('200 records negative feedback', async () => {
    mockService.recordFeedback.mockResolvedValueOnce(undefined);

    const res = await app.inject({
      method: 'POST',
      url: '/api/kb/articles/a1/feedback',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ helpful: false }),
    });

    expect(res.statusCode).toBe(200);
    expect(mockService.recordFeedback).toHaveBeenCalledWith('a1', false);
  });

  it('422 with invalid body (missing helpful)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/kb/articles/a1/feedback',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    expect(res.statusCode).toBe(422);
  });

  it('422 with invalid body (helpful is string)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/kb/articles/a1/feedback',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ helpful: 'yes' }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('404 when article not found', async () => {
    const err = Object.assign(new Error('Article not found'), {
      code: 'KB_ARTICLE_NOT_FOUND',
      statusCode: 404,
      toResponse: () => ({ error: { message: 'Article not found', code: 'KB_ARTICLE_NOT_FOUND' } }),
    });
    Object.defineProperty(err, '_isDomainError', { value: true });
    mockService.recordFeedback.mockRejectedValueOnce(err);

    const res = await app.inject({
      method: 'POST',
      url: '/api/kb/articles/nonexistent/feedback',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ helpful: true }),
    });

    expect(res.statusCode).toBe(404);
  });

  it('accessible without authentication (public route)', async () => {
    mockService.recordFeedback.mockResolvedValueOnce(undefined);

    const res = await app.inject({
      method: 'POST',
      url: '/api/kb/articles/a1/feedback',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ helpful: true }),
    });

    expect(res.statusCode).toBe(200);
  });
});
